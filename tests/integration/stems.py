"""Exercise stem upload, isolation, replay and cleanup against a test server."""
import http.cookiejar
import json
import os
import time
import urllib.error
import urllib.request
import uuid

base = os.environ.get("TEST_BASE_URL", "http://127.0.0.1:3000")


def client():
    return urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar())
    )


def request(opener, method, path, data=None, headers=None):
    if isinstance(data, dict):
        data = json.dumps(data).encode()
        headers = {"Content-Type": "application/json", **(headers or {})}
    req = urllib.request.Request(
        base + path, data=data, method=method,
        headers={"Origin": base, **(headers or {})},
    )
    try:
        with opener.open(req, timeout=30) as response:
            return response.status, response.read()
    except urllib.error.HTTPError as error:
        return error.code, error.read()


def expect_json(opener, method, path, data=None, expected=(200, 201)):
    status, body = request(opener, method, path, data)
    assert status in expected, (method, path, status, body[:500])
    return json.loads(body)


for _ in range(60):
    try:
        urllib.request.urlopen(base + "/health", timeout=1)
        break
    except (OSError, urllib.error.HTTPError):
        time.sleep(1)

owner, outsider, anonymous = client(), client(), client()
suffix = uuid.uuid4().hex
for opener, role in [(owner, "owner"), (outsider, "outsider")]:
    expect_json(opener, "POST", "/api/auth/sign-up/email", {
        "name": role, "email": f"{role}-{suffix}@example.invalid",
        "password": "test-password-123",
    })
project = expect_json(owner, "POST", "/api/projects", {"name": "Status test"})
pid = project["id"]


def create_track(name):
    ticket = expect_json(owner, "POST", "/api/upload/presigned", {
        "projectId": pid, "fileName": f"{name}.wav", "fileType": "audio/wav",
    })
    status, body = request(owner, "PUT", ticket["uploadUrl"],
                           b"RIFF" + b"\0" * 4 + b"WAVE" + b"\0" * 100,
                           {"Content-Type": "audio/wav"})
    assert status == 201, (status, body[:500])
    return expect_json(owner, "POST", f"/api/projects/{pid}/tracks", {
        "name": name, "audioUrl": ticket["objectUrl"], "waveformPeaks": [[0.1, 0.2]],
    })


first, second = create_track("First"), create_track("Second")
tid, other_tid = first["id"], second["id"]
vid = expect_json(owner, "GET", f"/api/tracks/{tid}/versions")[0]["id"]
other_vid = expect_json(owner, "GET", f"/api/tracks/{other_tid}/versions")[0]["id"]
stems = f"/api/tracks/{tid}/versions/{vid}/stems"
wrong_track = f"/api/tracks/{other_tid}/versions/{vid}/stems"
wrong_version = f"/api/tracks/{tid}/versions/{other_vid}/stems"
for path in [wrong_track, wrong_version]:
    assert request(owner, "GET", path)[0] == 404
    assert request(owner, "POST", path, {"action": "initiate", "fileName": "test.wav", "fileType": "audio/wav"})[0] == 404
for op in [outsider, anonymous]:
    assert request(op, "GET", stems)[0] in (401, 404)
    assert request(op, "POST", stems, {"action": "initiate", "fileName": "test.wav", "fileType": "audio/wav"})[0] in (401, 404)


def initiate_and_upload(content):
    ticket = expect_json(owner, "POST", stems, {"action": "initiate", "fileName": "stem.wav", "fileType": "audio/wav"})
    code, body = request(owner, "PUT", ticket["uploadUrl"], content, {"Content-Type": "audio/wav"})
    assert code == 201, (code, body[:300])
    return {"key": ticket["key"], "expires": ticket["expires"], "token": ticket["token"], "label": "Drums"}


invalid = initiate_and_upload(b"this is not audio")
assert request(owner, "POST", stems, invalid)[0] == 400
valid = initiate_and_upload(b"RIFF" + b"\0" * 4 + b"WAVE" + b"\0" * 100)
assert request(outsider, "POST", stems, valid)[0] in (401, 404)
assert request(owner, "POST", wrong_track, valid)[0] == 404
assert request(owner, "POST", wrong_version, valid)[0] == 404
created = expect_json(owner, "POST", stems, valid)
assert request(owner, "POST", stems, valid)[0] not in (200, 201)
listed = expect_json(owner, "GET", stems)
assert len(listed) == 1 and listed[0]["id"] == created["id"] and listed[0]["label"] == "Drums"
download = listed[0]["downloadUrl"]
assert request(owner, "GET", download)[0] == 200
assert request(outsider, "GET", download)[0] in (401, 404)
assert request(owner, "DELETE", wrong_version + "/" + created["id"])[0] == 404
assert request(outsider, "DELETE", stems + "/" + created["id"])[0] in (401, 404)
assert request(owner, "DELETE", stems + "/" + created["id"])[0] == 200
assert request(owner, "GET", download)[0] == 404
assert expect_json(owner, "GET", stems) == []
# Deleting a track must remove its stems as well as their records.
valid = initiate_and_upload(b"RIFF" + b"\0" * 4 + b"WAVE" + b"\0" * 100)
expect_json(owner, "POST", stems, valid)
download = expect_json(owner, "GET", stems)[0]["downloadUrl"]
assert request(owner, "DELETE", f"/api/tracks/{tid}")[0] == 200
assert request(owner, "GET", download)[0] == 404
assert request(owner, "GET", stems)[0] == 404
# Membership grants the same stem access as other project work.
invitation = expect_json(owner, "POST", f"/api/projects/{pid}/invitations", {})
expect_json(outsider, "POST", f'/api/invitations/{invitation["token"]}/accept')
tid, vid = other_tid, other_vid
stems = f"/api/tracks/{tid}/versions/{vid}/stems"
valid = initiate_and_upload(b"RIFF" + b"\0" * 4 + b"WAVE" + b"\0" * 100)
expect_json(owner, "POST", stems, valid)
assert len(expect_json(outsider, "GET", stems)) == 1
old_download = expect_json(owner, "GET", stems)[0]["downloadUrl"]
# A second full mix permits deletion of the first version.
ticket = expect_json(owner, "POST", "/api/upload/presigned", {"projectId": pid, "fileName": "new.wav", "fileType": "audio/wav"})
assert request(owner, "PUT", ticket["uploadUrl"], b"RIFF" + b"\0" * 4 + b"WAVE" + b"\0" * 100, {"Content-Type": "audio/wav"})[0] == 201
new_version = expect_json(owner, "POST", f"/api/tracks/{tid}/versions", {"audioUrl": ticket["objectUrl"], "waveformPeaks": [[0.1, 0.2]]})
assert request(owner, "DELETE", f"/api/tracks/{tid}/versions/{vid}")[0] == 200
assert request(owner, "GET", old_download)[0] == 404
vid = new_version["id"]
stems = f"/api/tracks/{tid}/versions/{vid}/stems"
valid = initiate_and_upload(b"RIFF" + b"\0" * 4 + b"WAVE" + b"\0" * 100)
expect_json(owner, "POST", stems, valid)
project_download = expect_json(owner, "GET", stems)[0]["downloadUrl"]
assert request(owner, "DELETE", f"/api/projects/{pid}")[0] == 200
assert request(owner, "GET", project_download)[0] == 404
print("stem upload, member access, isolation, replay and version/track/project cleanup passed")

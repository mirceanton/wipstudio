"""Exercise track status persistence, filtering and project access against a test server."""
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
assert first["status"] == second["status"] == "in_progress"
updated = expect_json(owner, "PATCH", f'/api/tracks/{first["id"]}', {"status": "done"})
assert updated["status"] == "done"
assert expect_json(owner, "GET", f'/api/tracks/{first["id"]}')["status"] == "done"
for value, expected_id in [("done", first["id"]), ("in_progress", second["id"])]:
    result = expect_json(owner, "GET", f"/api/projects/{pid}/tracks?status={value}")
    assert result["pagination"]["total"] == 1 and [t["id"] for t in result["data"]] == [expected_id]
assert request(owner, "PATCH", f'/api/tracks/{first["id"]}', {"status": "invalid"})[0] == 400
assert request(owner, "GET", f"/api/projects/{pid}/tracks?status=invalid")[0] == 400
for opener in [outsider, anonymous]:
    assert request(opener, "PATCH", f'/api/tracks/{first["id"]}', {"status": "todo"})[0] in (401, 404)
    assert request(opener, "GET", f"/api/projects/{pid}/tracks?status=done")[0] in (401, 404)
assert expect_json(owner, "GET", f'/api/tracks/{first["id"]}')["status"] == "done"
invitation = expect_json(owner, "POST", f"/api/projects/{pid}/invitations", {})
expect_json(outsider, "POST", f'/api/invitations/{invitation["token"]}/accept')
updated = expect_json(outsider, "PATCH", f'/api/tracks/{first["id"]}', {"status": "todo"})
assert updated["status"] == "todo"
assert expect_json(owner, "GET", f'/api/tracks/{first["id"]}')["status"] == "todo"
print("track status persistence, filtering and access passed")

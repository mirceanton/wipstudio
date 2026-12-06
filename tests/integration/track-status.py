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
assert any(p["id"] == pid for p in expect_json(outsider, "GET", "/api/projects?limit=100")["data"])
assert expect_json(outsider, "GET", f"/api/projects/{pid}")["id"] == pid
assert expect_json(outsider, "PATCH", f"/api/projects/{pid}", {"name": "Shared project"})["name"] == "Shared project"
assert expect_json(outsider, "GET", f"/api/projects/{pid}/tracks?status=done")["pagination"]["total"] == 1
assert request(anonymous, "GET", f"/api/projects/{pid}")[0] == 401
assert request(anonymous, "PATCH", f'/api/tracks/{first["id"]}', {"status": "todo"})[0] == 401
updated = expect_json(outsider, "PATCH", f'/api/tracks/{first["id"]}', {"status": "todo"})
assert updated["status"] == "todo"
assert expect_json(owner, "GET", f'/api/tracks/{first["id"]}') ["status"] == "todo"
expect_json(outsider, "DELETE", f"/api/projects/{pid}")
assert request(owner, "GET", f"/api/projects/{pid}")[0] == 404
print("track status persistence, filtering and access passed")

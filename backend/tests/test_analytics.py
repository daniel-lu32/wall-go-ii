import datetime as dt

from fastapi.testclient import TestClient

from app.analytics import Analytics, build_report, utc_day
from app.main import app
from app.store.memory import MemoryStore

from .test_api import guest, recv_until

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"
PHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1"


def test_pages_are_folded_and_bots_ignored():
    a = Analytics("secret", {"monochrome"})
    assert a.page("/") == "/" and a.page("/games/") == "/games"
    assert a.page("/games/monochrome?x=1") == "/games/monochrome"
    assert a.page("/games/nope") is None and a.page("https://evil.example/") is None
    assert a.page("/room?code=ABCD") == "/room" and a.page("/wp-admin") == "/other"
    assert not a.track("/", None, "Googlebot/2.1", "1.2.3.4")
    assert not a.track("/", None, "Mozilla/5.0 HeadlessChrome/120", "1.2.3.4")
    assert a.referrer_host("https://www.reddit.com/r/x", "genius.example") == "reddit.com"
    assert a.referrer_host("https://genius.example/games", "genius.example") is None


def test_visitors_are_daily_and_anonymous():
    a = Analytics("secret", set())
    day = 1_767_225_600.0  # some UTC midnight
    a.track("/", "https://news.example/", UA, "1.2.3.4", now=day + 10)
    a.track("/about", None, UA, "1.2.3.4", now=day + 20)
    a.track("/", None, UA, "1.2.3.4", now=day + 30)
    a.track("/", None, PHONE, "5.6.7.8", now=day + 40)
    a.track("/", None, UA, "1.2.3.4", now=day + 86_400 + 5)  # the next day
    visits, _, _ = a.drain()
    by_day: dict = {}
    for d, visitor, path, views, ref, device in visits:
        by_day.setdefault(d, set()).add(visitor)
        assert "1.2.3.4" not in visitor and len(visitor) == 16
    days = sorted(by_day)
    assert len(by_day[days[0]]) == 2 and len(by_day[days[1]]) == 1
    assert by_day[days[0]].isdisjoint(by_day[days[1]])  # nothing links one day to the next
    home = [v for v in visits if v[0] == days[0] and v[2] == "/" and v[5] == "desktop"]
    assert home[0][3] == 2 and home[0][4] == "news.example"
    assert not a.pending()


async def test_memory_store_report():
    store = MemoryStore()
    a = Analytics("k", {"monochrome"})
    now = dt.datetime.now(dt.UTC).timestamp()
    a.track("/", None, UA, "1.1.1.1", now=now)
    a.track("/games/monochrome", None, PHONE, "2.2.2.2", now=now)
    a.count("games", "monochrome", now=now)
    a.count("finished", "monochrome", now=now)
    a.count("seconds", "monochrome", 300, now=now)
    a.online(3, now=now)
    batch = a.drain()
    await store.record_usage(*batch)
    await store.record_usage(*batch)  # a second batch adds up
    await store.ensure_profile("00000000-0000-0000-0000-000000000001", True, None)
    since = utc_day() - dt.timedelta(days=6)
    report = build_report(await store.usage_stats(since), since, 7, {"monochrome": "Monochrome"})
    today = report["daily"][-1]
    assert len(report["daily"]) == 7 and today["visitors"] == 2 and today["views"] == 4
    assert today["games"] == 2 and today["peak"] == 3 and today["newGuests"] == 1
    assert report["games"][0]["id"] == "monochrome" and report["games"][0]["avgMinutes"] == 5.0
    assert report["devices"] == {"desktop": 1, "mobile": 1}
    assert report["totals"]["visits"] == 2 and report["allTime"]["players"] == 1


def test_track_and_stats_endpoints():
    with TestClient(app) as client:
        headers = {"User-Agent": UA, "Origin": "http://localhost:3000", "Content-Type": "text/plain"}
        assert client.post("/api/track", content=b'{"p": "/", "r": "https://www.example.org/"}', headers=headers).status_code == 204
        assert client.post("/api/track", content=b'{"p": "/games/monochrome"}', headers=headers).status_code == 204
        assert client.post("/api/track", content=b"not json", headers=headers).status_code == 204
        token = guest(client)
        with client.websocket_connect("/ws") as ws:
            ws.send_json({"t": "auth", "token": token})
            recv_until(ws, lambda m: m["t"] == "welcome")
            ws.send_json({"t": "create", "game": "monochrome", "opts": {}, "public": False})
            recv_until(ws, lambda m: m["t"] == "room")
            ws.send_json({"t": "bot.add"})
            recv_until(ws, lambda m: m["t"] == "room" and len(m["room"]["members"]) == 2)
            ws.send_json({"t": "start"})
            recv_until(ws, lambda m: m["t"] == "room" and m["room"]["status"] == "playing")
        report = client.get("/api/stats?days=7").json()
        today = report["daily"][-1]
        assert today["visitors"] >= 1 and today["views"] >= 2 and today["games"] >= 1
        mono = next(g for g in report["games"] if g["id"] == "monochrome")
        assert mono["tables"] >= 1 and mono["practice"] >= 1 and mono["seats_bot"] >= 1
        assert any(r["host"] == "example.org" for r in report["referrers"])
        assert report["now"]["store"] == "memory"

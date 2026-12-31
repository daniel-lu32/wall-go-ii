"""End-to-end through FastAPI: guest login, rooms over WebSocket, a full game with a bot."""

from __future__ import annotations

import time

from fastapi.testclient import TestClient

from app.main import app


def recv_until(ws, pred, limit=400):
    for _ in range(limit):
        msg = ws.receive_json()
        if pred(msg):
            return msg
    raise AssertionError("expected message not received")


def guest(client):
    res = client.post("/api/guest")
    assert res.status_code == 200
    return res.json()["token"]


def test_health_and_config():
    with TestClient(app) as client:
        assert client.get("/api/health").json()["ok"] is True
        cfg = client.get("/api/config").json()
        assert cfg["auth"] == "guest"
        assert any(g["id"] == "monochrome" for g in client.get("/api/games").json())


def test_profile_rename():
    with TestClient(app) as client:
        token = guest(client)
        h = {"Authorization": f"Bearer {token}"}
        assert client.get("/api/me", headers=h).status_code == 200
        res = client.patch("/api/me", json={"name": "  Ada   Lovelace "}, headers=h)
        assert res.json()["name"] == "Ada Lovelace"
        assert client.patch("/api/me", json={"name": "x"}, headers=h).status_code == 400
        assert client.get("/api/me").status_code == 401


def test_bad_token_rejected():
    with TestClient(app) as client, client.websocket_connect("/ws") as ws:
        ws.send_json({"t": "auth", "token": "nope"})
        assert ws.receive_json()["t"] == "autherror"


def test_two_humans_play_monochrome():
    with TestClient(app) as client:
        t1, t2 = guest(client), guest(client)
        with client.websocket_connect("/ws") as a, client.websocket_connect("/ws") as b:
            a.send_json({"t": "auth", "token": t1})
            me_a = recv_until(a, lambda m: m["t"] == "welcome")["me"]
            b.send_json({"t": "auth", "token": t2})
            recv_until(b, lambda m: m["t"] == "welcome")
            a.send_json({"t": "create", "game": "monochrome", "opts": {"turn": 0}})
            room = recv_until(a, lambda m: m["t"] == "room")["room"]
            code = room["code"]
            assert room["host"] == me_a["id"]
            b.send_json({"t": "join", "code": code.lower()})
            recv_until(b, lambda m: m["t"] == "room" and len(m["room"]["members"]) == 2)
            a.send_json({"t": "start"})
            sockets = {}
            msg_a = recv_until(a, lambda m: m["t"] == "room" and m["room"]["status"] == "playing")
            msg_b = recv_until(b, lambda m: m["t"] == "room" and m["room"]["status"] == "playing")
            sockets[msg_a["you"]["seat"]] = a
            sockets[msg_b["you"]["seat"]] = b
            last = {0: None, 1: None}
            last[msg_a["you"]["seat"]] = msg_a
            last[msg_b["you"]["seat"]] = msg_b
            for _ in range(200):
                view = last[0]["view"]
                if view["finished"]:
                    break
                mover = view["toMove"]
                hand = last[mover]["view"]["hand"]
                tile = hand[-1] if mover == 0 else hand[0]
                sockets[mover].send_json({"t": "act", "a": {"type": "play", "tile": tile}})
                v0 = last[0]["v"]
                for seat, ws in sockets.items():
                    last[seat] = recv_until(ws, lambda m: m["t"] == "room" and m["v"] > v0)
            assert last[0]["room"]["status"] == "finished"
            assert last[0]["room"]["results"]


def test_bot_game_runs_itself():
    with TestClient(app) as client:
        token = guest(client)
        with client.websocket_connect("/ws") as ws:
            ws.send_json({"t": "auth", "token": token})
            recv_until(ws, lambda m: m["t"] == "welcome")
            ws.send_json({"t": "create", "game": "monochrome", "opts": {"turn": 0}, "public": False})
            recv_until(ws, lambda m: m["t"] == "room")
            ws.send_json({"t": "bot.add"})
            recv_until(ws, lambda m: m["t"] == "room" and len(m["room"]["members"]) == 2)
            ws.send_json({"t": "start"})
            first = recv_until(ws, lambda m: m["t"] == "room" and m["room"]["status"] == "playing")
            seat = first["you"]["seat"]
            pending = [first]  # we may be first to move: act on this view too
            deadline = time.time() + 120
            sent_at = None  # hand size we last moved from: never resend a stale move
            v = None
            while time.time() < deadline:
                msg = pending.pop() if pending else ws.receive_json()
                if msg["t"] == "error" and v is not None:  # rate limited: back off, retry
                    time.sleep(0.2)
                    sent_at = None
                elif msg["t"] != "room":
                    continue
                else:
                    v = msg["view"]
                    if msg["room"]["status"] == "finished":
                        break
                key = (v["replay"], len(v["hand"]))
                if v["toMove"] == seat and key != sent_at:
                    sent_at = key
                    ws.send_json({"t": "act", "a": {"type": "play", "tile": v["hand"][-1]}})
            else:
                raise AssertionError("bot game did not finish")
            ws.send_json({"t": "chat", "text": "gg"})
            recv_until(ws, lambda m: m["t"] == "chat" and m["message"]["text"] == "gg")


def test_skip_ahead_ends_a_wait_nobody_human_owes():
    with TestClient(app) as client:
        token = guest(client)
        with client.websocket_connect("/ws") as ws:
            ws.send_json({"t": "auth", "token": token})
            recv_until(ws, lambda m: m["t"] == "welcome")
            ws.send_json({"t": "create", "game": "hand-picked", "opts": {}, "public": False})
            recv_until(ws, lambda m: m["t"] == "room")
            ws.send_json({"t": "bot.add"})
            recv_until(ws, lambda m: m["t"] == "room" and len(m["room"]["members"]) == 2)
            ws.send_json({"t": "start"})
            deadline = time.time() + 60
            acted = set()
            while time.time() < deadline:
                msg = ws.receive_json()
                if msg["t"] != "room" or not msg["view"]:
                    continue
                v, me = msg["view"], msg["you"]["seat"]
                if v["phase"] == "pick" and v["challenger"] == me and ("p", v["round"]) not in acted:
                    acted.add(("p", v["round"]))
                    assert not msg["room"]["hurry"]["ok"]  # I owe a move: no skipping
                    free = next(i for i, s in enumerate(v["crowd"]) if not s["used"])
                    ws.send_json({"t": "act", "a": {"type": "pick", "spectator": free, "throw": "rock"}})
                elif v["phase"] == "bet" and v["bettor"] == me and ("b", v["round"]) not in acted:
                    acted.add(("b", v["round"]))
                    ws.send_json({"t": "act", "a": {"type": "bet", "call": "win"}})
                elif v["phase"] == "reveal" and msg["room"]["hurry"]["ok"]:
                    rnd, asked = v["round"], time.time()
                    ws.send_json({"t": "hurry"})
                    nxt = recv_until(ws, lambda m: m["t"] == "room" and m["view"] and m["view"]["round"] > rnd)
                    assert time.time() - asked < 2.5  # the 3.5 s reveal pause was cut short
                    assert nxt["room"]["hurry"]["ids"] == []
                    break
            else:
                raise AssertionError("never reached a skippable reveal")

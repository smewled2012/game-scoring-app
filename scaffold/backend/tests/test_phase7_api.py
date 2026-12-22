import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.core.database import engine, get_db
from app.core.database import Base


@pytest.fixture(scope="module", autouse=True)
def create_schema():
    Base.metadata.create_all(bind=engine)


@pytest.fixture()
def db_session():
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection)

    def override_get_db():
        try:
            yield session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    yield session

    app.dependency_overrides.clear()
    session.close()
    transaction.rollback()
    connection.close()


@pytest.fixture()
def client(db_session):
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture()
def unique_email():
    return f"pytest-{uuid.uuid4().hex}@example.com"


def login_headers(client: TestClient, email: str, password: str = "TestPass2026!"):
    register = client.post(
        "/auth/register",
        json={"name": "Phase 7 Tester", "email": email, "password": password},
    )
    assert register.status_code == 201

    login = client.post(
        "/auth/login",
        data={"username": email, "password": password},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert "running" in response.json()["status"].lower()


def test_game_type_catalogue_and_filter(client):
    response = client.get("/game-types")
    assert response.status_code == 200
    names = {game_type["name"] for game_type in response.json()}
    assert {"Darts", "Billiards", "Table Tennis"}.issubset(names)


def test_register_login_and_profile(client, unique_email):
    headers = login_headers(client, unique_email)

    profile = client.get("/users/me", headers=headers)
    assert profile.status_code == 200
    assert profile.json()["email"] == unique_email


def test_create_game_duplicate_players_are_rejected(client, unique_email):
    headers = login_headers(client, unique_email)
    game_types = client.get("/game-types").json()
    darts = next(game for game in game_types if game["name"] == "Darts")

    response = client.post(
        "/sessions",
        headers=headers,
        json={
            "game_type_id": darts["id"],
            "name": "Duplicate Name Test",
            "session_type": "casual",
            "start_date": "2026-12-22",
            "participants": [{"name": "Alex"}, {"name": "alex"}],
        },
    )
    assert response.status_code == 400
    assert "unique" in response.text.lower()


def test_create_rounds_totals_finish_and_unauthorized_correction(client, unique_email):
    headers = login_headers(client, unique_email)
    game_types = client.get("/game-types").json()
    darts = next(game for game in game_types if game["name"] == "Darts")

    game = client.post(
        "/sessions",
        headers=headers,
        json={
            "game_type_id": darts["id"],
            "name": "Phase 7 Verified Game",
            "session_type": "casual",
            "start_date": "2026-12-22",
            "participants": [{"name": "Alex"}, {"name": "Sam"}],
        },
    )
    assert game.status_code == 201
    session_id = game.json()["id"]

    standings = client.get(f"/sessions/{session_id}/standings").json()

    first_round = client.post(
        "/matches",
        headers=headers,
        json={
            "session_id": session_id,
            "notes": "Round 1",
            "results": [
                {"participant_id": standings[0]["participant_id"], "score": 20, "is_winner": True},
                {"participant_id": standings[1]["participant_id"], "score": 10, "is_winner": False},
            ],
        },
    )
    assert first_round.status_code == 201

    second_round = client.post(
        "/matches",
        headers=headers,
        json={
            "session_id": session_id,
            "notes": "Round 2",
            "results": [
                {"participant_id": standings[0]["participant_id"], "score": 15, "is_winner": False},
                {"participant_id": standings[1]["participant_id"], "score": 25, "is_winner": True},
            ],
        },
    )
    assert second_round.status_code == 201

    matches = client.get(f"/sessions/{session_id}/matches")
    assert matches.status_code == 200
    assert [match["round_number"] for match in matches.json()] == [1, 2]

    standings = client.get(f"/sessions/{session_id}/standings").json()
    totals = {row["user_name"]: row["total_points"] for row in standings}
    assert totals == {"Alex": 35, "Sam": 35}

    finished = client.post(f"/sessions/{session_id}/finish", headers=headers)
    assert finished.status_code == 200
    assert finished.json()["status"] == "completed"

    rejected = client.post(
        "/matches",
        headers=headers,
        json={
            "session_id": session_id,
            "results": [
                {"participant_id": standings[0]["participant_id"], "score": 1, "is_winner": False},
                {"participant_id": standings[1]["participant_id"], "score": 1, "is_winner": False},
            ],
        },
    )
    assert rejected.status_code == 409


def test_negative_score_is_rejected(client, unique_email):
    headers = login_headers(client, unique_email)
    game_types = client.get("/game-types").json()
    darts = next(game for game in game_types if game["name"] == "Darts")

    game = client.post(
        "/sessions",
        headers=headers,
        json={
            "game_type_id": darts["id"],
            "name": "Negative Score Test",
            "session_type": "casual",
            "participants": [{"name": "Negative A"}, {"name": "Negative B"}],
        },
    )
    assert game.status_code == 201

    standings = client.get(f"/sessions/{game.json()['id']}/standings").json()
    response = client.post(
        "/matches",
        headers=headers,
        json={
            "session_id": game.json()["id"],
            "results": [
                {"participant_id": standings[0]["participant_id"], "score": -1, "is_winner": False},
                {"participant_id": standings[1]["participant_id"], "score": 5, "is_winner": True},
            ],
        },
    )
    assert response.status_code == 422


def test_history_and_leaderboard(client):
    leaderboard = client.get("/leaderboard")
    assert leaderboard.status_code == 200
    assert isinstance(leaderboard.json(), list)

    history = client.get("/sessions/history/completed")
    assert history.status_code == 200
    assert isinstance(history.json(), list)

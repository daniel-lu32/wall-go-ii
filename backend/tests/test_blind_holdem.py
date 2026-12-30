from app.games.blind_holdem import BlindHoldem, hand_key, hand_name

from .harness import make, play_out


def test_hand_ranking():
    trips, straight, pair, high = hand_key([4, 4, 4]), hand_key([3, 4, 5]), hand_key([9, 9, 1]), hand_key([10, 8, 2])
    assert trips > straight > pair > high
    assert hand_key([8, 9, 10]) > hand_key([1, 2, 3])
    assert hand_key([5, 5, 9]) > hand_key([5, 5, 2])  # kicker
    assert hand_key([6, 6, 1]) > hand_key([5, 5, 10])  # higher pair first
    assert hand_key([10, 1, 2]) < hand_key([1, 2, 3])  # no wrap-around straight
    assert hand_name([7, 7, 2]) == "a pair of 7s"


def test_shared_cards_visible_private_card_hidden():
    g = make(BlindHoldem, 2)
    v0, v1, w = g.view(0), g.view(1), g.view(None)
    assert v0["shared"] == v1["shared"] == g.shared
    assert v0["cards"] == [None, g.cards[1]] and v1["cards"] == [g.cards[0], None]
    assert w["cards"] == [None, None]


def test_fines_for_folding_made_hands():
    g = make(BlindHoldem, 2)
    g.shared = [4, 5]
    assert g._fine_for(6)[0] == 10  # straight
    assert g._fine_for(4)[0] == 5  # pair
    assert g._fine_for(9)[0] == 0
    g.shared = [7, 7]
    assert g._fine_for(7)[0] == 10  # three of a kind


def test_bots_conserve_chips():
    for seed in range(15):
        g = play_out(BlindHoldem, 2, seed)
        assert sum(g.chips) + g.carry == 40

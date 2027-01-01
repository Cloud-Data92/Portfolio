"""Make up twelve weeks of delivery orders, feed updates and route plans.

The seed is fixed, so every run writes the same files to data/. The mess is on
purpose: repeats, late arrivals, missing IDs, clocks that disagree, and a
webhook outage in weeks seven and eight.
"""
import csv
import random
from datetime import date, datetime, time, timedelta
from pathlib import Path

OUT = Path(__file__).resolve().parent / "data"
START, WEEKS = date(2026, 9, 7), 12
CUTOFF = datetime(2026, 12, 1, 12, 0)
MARKETS = {  # hours from UTC, orders per day, carriers
    "Harbor": (-5, 16, ["Carrier A", "Carrier C", "Carrier D"]),
    "Lakeside": (-6, 12, ["Carrier A", "Carrier B"]),
    "Prairie": (-6, 10, ["Carrier B", "Carrier C"]),
    "Mesa": (-7, 13, ["Carrier A", "Carrier D"]),
    "Summit": (-7, 9, ["Carrier B", "Carrier C"]),
    "Coastal": (-8, 17, ["Carrier A", "Carrier C", "Carrier D"]),
}
MISS_RATE = {"Carrier A": 0.040, "Carrier B": 0.050, "Carrier C": 0.075, "Carrier D": 0.055}

rng = random.Random(20270101)
orders, events, identity_map, route_snapshot, route_current = [], [], [], [], []
counters = {"order": 41200, "delivery": 70100, "event": 0, "route": 3000}


def minutes(n):
    return timedelta(minutes=n)


def next_id(kind):
    counters[kind] += 1
    return counters[kind]


def send(feed, key, status, when, lag, utc, who):
    """Record one update. `when` is local time; feeds report UTC."""
    n, happened = next_id("event"), when - timedelta(hours=utc)
    market, carrier, day = who
    events.append(dict(event_id=n, feed=feed, source_key=key, market=market, carrier=carrier, service_date=day,
                       event_key=f"{feed[:3].upper()}-{n:06d}", status=status, event_time_utc=happened,
                       received_utc=happened + minutes(lag)))
    return events[-1]


def resend(event, lag):
    """Send the same update again, later."""
    events.append({**event, "event_id": next_id("event"), "received_utc": event["received_utc"] + minutes(lag)})


def held_up_rate(carrier, week):
    """How often an old webhook update is stuck in retries."""
    if carrier == "Carrier C" and week in (6, 7):
        return 0.42
    if carrier == "Carrier C" and week in (5, 8):
        return 0.10
    return 0.07 if week in (6, 7) else 0.035


def plan_routes(market, carriers, count):
    """Group the day's stops into routes of four or five, as planned the night before."""
    stops = []
    while len(stops) < count:
        delivery, order = f"DLV-{next_id('delivery')}", next_id("order")
        work_orders = (1, 2) if rng.random() < 0.06 else (1,)
        stops += [(delivery, f"ORD-{order}", n) for n in work_orders]
    routes = [dict(route=f"RT-{next_id('route')}", carrier=rng.choice(carriers),
                   driver=f"Driver {rng.randint(1, 240):03d}", stops=[])
              for _ in range(max(1, round(len(stops) / 4.4)))]
    last = None
    for i, stop in enumerate(stops):
        route = last if last and stop[2] == 2 else routes[i % len(routes)]
        route["stops"].append(stop)
        last = route
    return routes


def change_routes(planned, busy):
    """Next-day changes: drop a route, swap a driver, or add a route."""
    routes = [dict(r, stops=list(r["stops"])) for r in planned]
    if len(routes) > 1:
        for route in list(routes):
            if len(routes) > 1 and rng.random() < (0.20 if busy else 0.045):
                routes.remove(route)
                for stop in route["stops"]:
                    min(routes, key=lambda r: len(r["stops"]))["stops"].append(stop)
    for route in routes:
        if rng.random() < (0.13 if busy else 0.05):
            route["driver"] = f"Driver {rng.randint(1, 240):03d}"
    if rng.random() < 0.07:
        longest = max(routes, key=lambda r: len(r["stops"]))
        if len(longest["stops"]) > 3:
            routes.append(dict(route=f"RT-{next_id('route')}", carrier=longest["carrier"],
                               driver=f"Driver {rng.randint(1, 240):03d}",
                               stops=[longest["stops"].pop(), longest["stops"].pop()]))
    return routes


def feed_keys(order, work_order):
    """Each feed has its own ID. Some never reach the map, and a few point to two orders."""
    keys = {"Order system": f"{order}-{work_order}", "Carrier app": f"APP-{rng.randint(10**6, 10**7 - 1)}",
            "Webhook": f"WH-{rng.getrandbits(32):08x}"}
    all_lost = rng.random() < 0.006
    for feed, key in keys.items():
        roll = rng.random()
        if all_lost or (feed != "Order system" and roll < 0.006):
            continue
        identity_map.append(dict(feed=feed, source_key=key, order_id=order, work_order=work_order))
        if feed != "Order system" and roll > 0.998:
            identity_map.append(dict(feed=feed, source_key=key, order_id=f"ORD-{int(order[4:]) - 1}", work_order=1))
    return keys


def deliver(keys, day, week, market, carrier, utc, at, cancelled):
    """Send every update for one work order. Returns when the driver finished."""
    def update(feed, status, when, lag):
        send(feed, keys[feed], status, when, lag, utc, (market, carrier, day))

    created = datetime.combine(day, time(5, 15)) + minutes(rng.randint(0, 50))
    left = datetime.combine(day, time(6, 40)) + minutes(rng.randint(0, 45))
    update("Order system", "Pending", created, rng.randint(1, 5))
    if cancelled:
        if rng.random() < 0.35:
            update("Carrier app", "Out for delivery", left, rng.randint(0, 5))
        if rng.random() < 0.10:
            update("Webhook", "Completed", at, rng.randint(1, 9))
            update("Order system", "Pending", at + minutes(rng.randint(20, 60)), rng.randint(1, 5))
        return at

    app, web, offline = rng.random() > 0.024, rng.random() > 0.018, rng.random() < 0.035

    def app_lag():
        return rng.randint(70, 230) if offline else round(rng.expovariate(1 / 2.5))

    def web_lag():
        return 1 + round(rng.expovariate(1 / 7))

    def missed():
        if app:
            update("Carrier app", "Missed", at, app_lag())
        if web:
            update("Webhook", "Missed", at + minutes(1), web_lag())

    if app:
        update("Carrier app", "Out for delivery", left, app_lag())
    if web:
        update("Webhook", "Out for delivery", left + minutes(rng.randint(0, 4)), web_lag())

    miss = MISS_RATE[carrier] * (1.5 if week == 10 else 1) * (1.25 if market in ("Coastal", "Summit") else 0.9)
    roll = rng.random()
    if roll < miss:
        missed()
        if rng.random() > 0.10:
            update("Order system", "Missed", at + minutes(rng.randint(2, 9)), rng.randint(8, 55))
        return at
    if roll < miss + 0.016:
        return at  # no final update ever arrives

    second_try = roll < miss + 0.016 + 0.035
    if second_try:
        missed()
        at += minutes(rng.randint(70, 170))
    held_up = web and rng.random() < held_up_rate(carrier, week)
    done = at + minutes(rng.randint(12, 48)) if held_up and not second_try else at
    if app:
        update("Carrier app", "Completed", done, app_lag())
    if web:
        lag = web_lag()
        update("Webhook", "Completed", done + minutes(1), lag)
        if rng.random() < 0.55:
            update("Webhook", "Proof of delivery", done + minutes(rng.randint(3, 14)), web_lag())
    if rng.random() > 0.045:
        update("Order system", "Completed", done + minutes(rng.randint(2, 9)), rng.randint(8, 55))
    if held_up:  # an old update lands after the order is already done
        update("Webhook", "Missed", done - minutes(rng.randint(8, 45)), rng.randint(75, 240))
    elif rng.random() < 0.007 and app:  # pressed by mistake afterwards
        update("Carrier app", "Missed", done + minutes(rng.randint(5, 40)), rng.randint(20, 80))
    return at


def build_day(week, weekday):
    day = START + timedelta(days=week * 7 + weekday)
    for market, (utc, size, carriers) in MARKETS.items():
        count = round(size * (1 + 0.10 * (week / 11)) * (1.12 if weekday in (4, 5) else 0.95) * rng.uniform(0.82, 1.18))
        planned = plan_routes(market, carriers, count)
        saved_at = datetime.combine(day - timedelta(days=1), time(20)) - timedelta(hours=utc)
        for r in planned:
            route_snapshot.append(dict(snapshot_utc=saved_at, service_date=day, market=market, route=r["route"],
                                       carrier=r["carrier"], driver=r["driver"], stops=len(r["stops"])))
        busy = (week in (3, 10) and market in ("Coastal", "Harbor")) or (week == 10 and weekday >= 3)
        running = change_routes(planned, busy)
        for r in running:
            route_current.append(dict(service_date=day, market=market, route=r["route"], carrier=r["carrier"],
                                      driver=r["driver"], stops=len(r["stops"])))
        for r in running:
            at = datetime.combine(day, time(7)) + minutes(rng.randint(0, 110))
            for delivery, order, work_order in r["stops"]:
                at += minutes(rng.randint(38, 88))
                cancelled = rng.random() < 0.032
                mode = rng.choices(["Flatbed", "Box truck", "Van"], [5, 3, 2])[0]
                orders.append(dict(delivery_id=delivery, order_id=order, work_order=work_order, service_date=day,
                                   market=market, carrier=r["carrier"], mode=mode, route=r["route"],
                                   cancelled="Y" if cancelled else "N"))
                keys = feed_keys(order, work_order)
                at = deliver(keys, day, week, market, r["carrier"], utc, at, cancelled)


def add_mess():
    for event in [e for e in events if rng.random() < 0.026]:
        resend(event, rng.randint(3, 90))
    early = [e for e in events if e["status"] in ("Out for delivery", "Pending")]
    rng.shuffle(early)
    for event in early[:38]:
        event["event_time_utc"] = None
    for event in early[38:90]:
        event["status"] = "STATUS_99"
    for event in early[90:150]:  # a clock running ahead
        event["received_utc"] = event["event_time_utc"] - minutes(rng.randint(1, 6))
    # Completions that only arrive after the reporting cutoff.
    late = [o for o in orders if str(o["service_date"]) >= "2026-11-26" and o["cancelled"] == "N"]
    rng.shuffle(late)
    web_keys = {(i["order_id"], i["work_order"]): i["source_key"] for i in identity_map if i["feed"] == "Webhook"}
    for o in late[:24]:
        key = web_keys.get((o["order_id"], o["work_order"]))
        if key:
            at = datetime.combine(o["service_date"], time(18))
            event = send("Webhook", key, "Completed", at, 0, MARKETS[o["market"]][0],
                         (o["market"], o["carrier"], o["service_date"]))
            event["received_utc"] = CUTOFF + minutes(rng.randint(30, 1500))
    events.sort(key=lambda e: (e["received_utc"], e["event_id"]))


def save(name, rows):
    with open(OUT / f"{name}.csv", "w", newline="") as f:
        writer = csv.DictWriter(f, list(rows[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


def main():
    OUT.mkdir(exist_ok=True)
    for week in range(WEEKS):
        for weekday in range(6):
            build_day(week, weekday)
    add_mess()
    for name, rows in (("orders", orders), ("events", events), ("identity_map", identity_map),
                       ("route_snapshot", route_snapshot), ("route_current", route_current)):
        save(name, rows)


if __name__ == "__main__":
    main()

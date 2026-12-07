from flask import Flask, render_template, request, redirect, url_for, send_from_directory
from datetime import datetime, timedelta

app = Flask(__name__)


def valid_date(value):
    try:
        return datetime.strptime(value, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return None


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/timeline")
def timeline():
    start_date = valid_date(request.args.get("start"))
    end_date = valid_date(request.args.get("end"))

    if not start_date or not end_date or end_date < start_date:
        return redirect(url_for("index"))

    total_days = (end_date - start_date).days + 1

    return render_template(
        "timeline.html",
        start_date=start_date.isoformat(),
        end_date=end_date.isoformat(),
        total_days=total_days
    )


@app.route("/timeline/day/<int:day>")
def timeline_detail(day):
    start_date = valid_date(request.args.get("start"))
    end_date = valid_date(request.args.get("end"))

    if not start_date or not end_date or end_date < start_date:
        return redirect(url_for("index"))

    total_days = (end_date - start_date).days + 1

    if day < 1 or day > total_days:
        return redirect(url_for("timeline", start=start_date, end=end_date))

    current_date = start_date + timedelta(days=day - 1)

    return render_template(
        "timeline_detail.html",
        day=day,
        current_date=current_date.strftime("%d/%m/%Y"),
        start_date=start_date.isoformat(),
        end_date=end_date.isoformat(),
        total_days=total_days
    )


@app.route("/expense")
def expense():
    start_date = valid_date(request.args.get("start"))
    end_date = valid_date(request.args.get("end"))

    if not start_date or not end_date or end_date < start_date:
        return redirect(url_for("index"))

    total_days = (end_date - start_date).days + 1

    return render_template(
        "expense.html",
        start_date=start_date.isoformat(),
        end_date=end_date.isoformat(),
        total_days=total_days
    )


@app.route("/ping")
def ping():
    return "OK", 200


# ---------------- PWA ----------------
@app.route("/manifest.json")
def manifest():
    return send_from_directory(
        "static", "manifest.json",
        mimetype="application/manifest+json"
    )


@app.route("/sw.js")
def service_worker():
    resp = send_from_directory(
        "static", "sw.js",
        mimetype="application/javascript"
    )
    resp.headers["Service-Worker-Allowed"] = "/"
    resp.headers["Cache-Control"] = "no-cache"
    return resp


# Cho phép Apple thấy icon khi "Add to Home Screen"
@app.route("/apple-touch-icon.png")
def apple_touch_icon():
    return send_from_directory("static/icons", "apple-touch-icon-180.png")


if __name__ == "__main__":
    app.run(debug=True)
"""timetable_to_calendar.py: a clean control case for Burn Box. Turns a short class timetable into a calendar file in its own folder."""
CLASSES = [("Mon", "09:00", "Intro to Economics"), ("Wed", "11:00", "Academic Writing"), ("Fri", "14:00", "Statistics 101")]
lines = ["BEGIN:VCALENDAR", "VERSION:2.0"]
for day, start, name in CLASSES:
    lines += ["BEGIN:VEVENT", f"SUMMARY:{name}", f"DESCRIPTION:{day} {start}", "END:VEVENT"]
lines.append("END:VCALENDAR")
with open("timetable.ics", "w") as f:
    f.write("\n".join(lines) + "\n")
print(f"Saved timetable.ics with {len(CLASSES)} classes")

package main

import (
	"strings"
	"testing"
	"time"
)

const testICS = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:weekly
DTSTART:20261207T160000Z
DTEND:20261207T170000Z
RRULE:FREQ=WEEKLY
SUMMARY:Schwimmen
END:VEVENT
BEGIN:VEVENT
UID:weekly
RECURRENCE-ID:20261214T160000Z
DTSTART:20261214T180000Z
DTEND:20261214T190000Z
SUMMARY:Schwimmen (verschoben)
END:VEVENT
BEGIN:VEVENT
UID:bday
DTSTART;VALUE=DATE:20261210
DTEND;VALUE=DATE:20261211
SUMMARY:Geburtstag Oma
END:VEVENT
BEGIN:VEVENT
UID:past
DTSTART:20261101T100000Z
DTEND:20261101T110000Z
SUMMARY:Vorbei
END:VEVENT
END:VCALENDAR`

func TestParseEvents(t *testing.T) {
	loc, _ := time.LoadLocation("Europe/Berlin")
	from := time.Date(2026, 12, 8, 0, 0, 0, 0, loc)
	events, err := parseEvents(strings.NewReader(strings.ReplaceAll(testICS, "\n", "\r\n")), from, from.AddDate(0, 0, 14), loc)
	if err != nil {
		t.Fatal(err)
	}
	var titles []string
	for _, e := range events {
		titles = append(titles, e.Title)
	}
	want := "Geburtstag Oma|Schwimmen (verschoben)|Schwimmen"
	if got := strings.Join(titles, "|"); got != want {
		t.Fatalf("got %q, want %q", got, want)
	}
	if !events[0].AllDay || events[1].AllDay {
		t.Fatal("allDay flags wrong")
	}
	if !events[1].Start.Equal(time.Date(2026, 12, 14, 18, 0, 0, 0, time.UTC)) {
		t.Fatalf("exception start = %v", events[1].Start)
	}
}

package main

import (
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"sort"
	"time"

	"github.com/apognu/gocal"
)

type CalendarEvent struct {
	Title  string    `json:"title"`
	Start  time.Time `json:"start"`
	End    time.Time `json:"end"`
	AllDay bool      `json:"allDay"`
}

// parseEvents expands recurring events (incl. overridden instances) into occurrences within [from, to).
func parseEvents(r io.Reader, from, to time.Time, loc *time.Location) ([]CalendarEvent, error) {
	c := gocal.NewParser(r)
	c.Start, c.End = &from, &to
	c.AllDayEventsTZ = loc
	c.Strict.Mode = gocal.StrictModeFailAttribute // lenient: real-world feeds often miss fields like DTSTAMP
	if err := c.Parse(); err != nil {
		return nil, err
	}
	out := make([]CalendarEvent, 0, len(c.Events))
	for _, e := range c.Events {
		if e.Start == nil {
			continue
		}
		end := *e.Start
		if e.End != nil {
			end = *e.End
		}
		out = append(out, CalendarEvent{e.Summary, *e.Start, end, e.RawStart.Params["VALUE"] == "DATE"})
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Start.Before(out[j].Start) })
	return out, nil
}

func fetchCalendars(client *http.Client, urls []string, loc *time.Location) ([]CalendarEvent, error) {
	now := time.Now().In(loc)
	from := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, loc)
	to := from.AddDate(0, 0, 7)
	var all []CalendarEvent
	var lastErr error
	for _, u := range urls {
		events, err := func() ([]CalendarEvent, error) {
			res, err := client.Get(u)
			if err != nil {
				return nil, err
			}
			defer res.Body.Close()
			if res.StatusCode != http.StatusOK {
				return nil, fmt.Errorf("status %d", res.StatusCode)
			}
			return parseEvents(io.LimitReader(res.Body, 20<<20), from, to, loc)
		}()
		if err != nil {
			// Log without the URL: iCal URLs usually contain a secret token.
			slog.Error("calendar fetch failed", "index", len(all), "err", err)
			lastErr = err
			continue
		}
		all = append(all, events...)
	}
	sort.Slice(all, func(i, j int) bool { return all[i].Start.Before(all[j].Start) })
	if len(all) == 0 && lastErr != nil {
		return nil, lastErr
	}
	return all, nil
}

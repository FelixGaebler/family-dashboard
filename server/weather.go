package main

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/url"
)

// fetchWeather returns the Open-Meteo forecast JSON as-is; the frontend reads its fields directly.
func fetchWeather(client *http.Client, lat, lon string) (json.RawMessage, error) {
	if lat == "" || lon == "" {
		return nil, errors.New("WEATHER_LAT/WEATHER_LON not set")
	}
	q := url.Values{
		"latitude": {lat}, "longitude": {lon}, "timezone": {"Europe/Berlin"}, "forecast_days": {"4"},
		"current": {"temperature_2m,weather_code"},
		"daily":   {"weather_code,temperature_2m_max,temperature_2m_min"},
	}
	res, err := client.Get("https://api.open-meteo.com/v1/forecast?" + q.Encode())
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("open-meteo status %d", res.StatusCode)
	}
	var raw json.RawMessage
	return raw, json.NewDecoder(res.Body).Decode(&raw)
}

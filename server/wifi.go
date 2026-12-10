package main

import (
	"context"
	"errors"
	"os/exec"
	"sort"
	"strconv"
	"strings"
	"time"
)

// Wi-Fi setup on the display (kiosk only): scan, status, connect via NetworkManager's nmcli.
// The app (user daydockd) is not root: polkit grants the netdev group Wi-Fi control (rootfs-overlay/etc/polkit-1/rules.d/50-daydock-wifi.rules).

type Network struct {
	SSID    string `json:"ssid"`
	Signal  int    `json:"signal"`
	Secured bool   `json:"secured"`
	Active  bool   `json:"active"`
}

type WifiStatus struct {
	Connectivity string    `json:"connectivity"` // full | limited | portal | none | unknown
	SSID         string    `json:"ssid"`         // currently connected network, "" if none
	Networks     []Network `json:"networks"`
}

// nmcli is a variable so tests can fake NetworkManager.
var nmcli = func(ctx context.Context, args ...string) ([]byte, error) {
	return exec.CommandContext(ctx, "nmcli", args...).CombinedOutput()
}

// splitTerse splits one line of `nmcli -t` output; values escape ':' as `\:` and '\' as `\\`.
func splitTerse(line string) []string {
	var out []string
	var cur strings.Builder
	for i := 0; i < len(line); i++ {
		switch {
		case line[i] == '\\' && i+1 < len(line):
			i++
			cur.WriteByte(line[i])
		case line[i] == ':':
			out = append(out, cur.String())
			cur.Reset()
		default:
			cur.WriteByte(line[i])
		}
	}
	return append(out, cur.String())
}

// parseScan: fields IN-USE,SSID,SIGNAL,SECURITY. One entry per SSID (strongest access point), hidden networks dropped, strongest first.
func parseScan(out string) []Network {
	best := map[string]Network{}
	for _, line := range strings.Split(strings.TrimSpace(out), "\n") {
		f := splitTerse(line)
		if len(f) < 4 || f[1] == "" {
			continue
		}
		sig, _ := strconv.Atoi(f[2])
		n := Network{SSID: f[1], Signal: sig, Secured: f[3] != "" && f[3] != "--", Active: f[0] == "*"}
		if old, ok := best[n.SSID]; !ok || n.Signal > old.Signal || n.Active {
			n.Active = n.Active || old.Active
			best[n.SSID] = n
		}
	}
	nets := make([]Network, 0, len(best))
	for _, n := range best {
		nets = append(nets, n)
	}
	sort.Slice(nets, func(i, j int) bool {
		if nets[i].Signal != nets[j].Signal {
			return nets[i].Signal > nets[j].Signal
		}
		return nets[i].SSID < nets[j].SSID
	})
	return nets
}

func wifiStatus(ctx context.Context) (WifiStatus, error) {
	st := WifiStatus{Connectivity: "unknown", Networks: []Network{}}
	if out, err := nmcli(ctx, "-t", "networking", "connectivity"); err == nil {
		st.Connectivity = strings.TrimSpace(string(out))
	}
	out, err := nmcli(ctx, "-t", "-f", "IN-USE,SSID,SIGNAL,SECURITY", "device", "wifi", "list", "--rescan", "auto")
	if err != nil {
		return st, errors.New(strings.TrimSpace(string(out)))
	}
	st.Networks = parseScan(string(out))
	for _, n := range st.Networks {
		if n.Active {
			st.SSID = n.SSID
		}
	}
	return st, nil
}

var errWrongPassword = errors.New("wrong password")
var errNotFound = errors.New("network not found")

func validWifiInput(ssid, password string) bool {
	return len(ssid) >= 1 && len(ssid) <= 32 && (password == "" || (len(password) >= 8 && len(password) <= 63))
}

// connectWifi creates/updates the NetworkManager profile for ssid and activates it; existing profiles stay as fallback.
// shortcut: the password is an nmcli argument (briefly visible in /proc to local users); fine on a single-user appliance.
func connectWifi(ctx context.Context, ssid, password string) error {
	ctx, cancel := context.WithTimeout(ctx, 45*time.Second)
	defer cancel()
	args := []string{"device", "wifi", "connect", ssid}
	if password != "" {
		args = append(args, "password", password)
	}
	out, err := nmcli(ctx, args...)
	if err == nil {
		return nil
	}
	msg := strings.ToLower(string(out))
	switch {
	case strings.Contains(msg, "secrets were required") || strings.Contains(msg, "psk") || strings.Contains(msg, "password"):
		// drop the profile with the wrong secret, otherwise NetworkManager keeps retrying it
		nmcli(context.Background(), "connection", "delete", "id", ssid)
		return errWrongPassword
	case strings.Contains(msg, "no network with ssid"):
		return errNotFound
	}
	return errors.New(strings.TrimSpace(string(out)))
}

package main

import (
	"context"
	"errors"
	"strings"
	"testing"
)

func TestParseScan(t *testing.T) {
	out := ` :FRITZ!Box 7590:72:WPA2
*:Zu Hause\:Gast:55:WPA2 WPA3
 :FRITZ!Box 7590:40:WPA2
 ::80:WPA2
 :Café offen:30:
 :Back\\slash:30:--
`
	got := parseScan(out)
	if len(got) != 4 {
		t.Fatalf("want 4 networks, got %+v", got)
	}
	if got[0].SSID != "FRITZ!Box 7590" || got[0].Signal != 72 || !got[0].Secured {
		t.Errorf("strongest first, dedup by SSID: %+v", got[0])
	}
	if got[1].SSID != "Zu Hause:Gast" || !got[1].Active {
		t.Errorf("escaped colon / active: %+v", got[1])
	}
	for _, n := range got {
		if (n.SSID == "Café offen" || n.SSID == `Back\slash`) && n.Secured {
			t.Errorf("open network marked secured: %+v", n)
		}
	}
}

func fakeNmcli(t *testing.T, out string, err error) *[]string {
	var calls []string
	old := nmcli
	nmcli = func(_ context.Context, args ...string) ([]byte, error) {
		calls = append(calls, strings.Join(args, " "))
		if args[0] == "connection" {
			return nil, nil
		}
		return []byte(out), err
	}
	t.Cleanup(func() { nmcli = old })
	return &calls
}

func TestConnectWifi(t *testing.T) {
	calls := fakeNmcli(t, "Device 'mlan0' successfully activated", nil)
	if err := connectWifi(context.Background(), "Neu", "geheim123"); err != nil {
		t.Fatal(err)
	}
	if (*calls)[0] != "device wifi connect Neu password geheim123" {
		t.Errorf("args: %v", *calls)
	}

	calls = fakeNmcli(t, "Error: Connection activation failed: Secrets were required, but not provided.", errors.New("exit 4"))
	if err := connectWifi(context.Background(), "Neu", "falsch123"); err != errWrongPassword {
		t.Fatalf("want wrong password, got %v", err)
	}
	if len(*calls) != 2 || !strings.HasPrefix((*calls)[1], "connection delete") {
		t.Errorf("wrong-password profile not removed: %v", *calls)
	}

	fakeNmcli(t, "Error: No network with SSID 'Weg' found.", errors.New("exit 10"))
	if err := connectWifi(context.Background(), "Weg", ""); err != errNotFound {
		t.Fatalf("want not found, got %v", err)
	}
}

func TestWifiRoutesKioskOnly(t *testing.T) {
	fakeNmcli(t, "", nil)
	h := testApp(t).routes()
	if w := do(t, h, "GET", "/api/wifi", phone, ""); w.Code != 401 {
		t.Errorf("phone may not scan: %d", w.Code)
	}
	if w := do(t, h, "POST", "/api/wifi/connect", phone, `{"ssid":"x","password":"12345678"}`); w.Code != 401 {
		t.Errorf("phone may not switch Wi-Fi: %d", w.Code)
	}
	if w := do(t, h, "POST", "/api/wifi/connect", kiosk, `{"ssid":"x","password":"kurz"}`); w.Code != 400 {
		t.Errorf("short WPA password accepted: %d", w.Code)
	}
	if w := do(t, h, "GET", "/api/wifi", kiosk, ""); w.Code != 200 {
		t.Errorf("kiosk scan: %d", w.Code)
	}
}

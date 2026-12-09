#!/usr/bin/env bash
# Read-only hardware acceptance test, run on the device:
#   scripts/remote-root.sh scripts/acceptance-test.sh
# Changes nothing on disk. Load/thermal testing: scripts/load-step-test.sh.
s(){ echo; echo "### $*"; }
s "System";       uname -a; cat /proc/device-tree/model; echo; . /etc/os-release; echo "$PRETTY_NAME"
s "Boot";         systemctl is-system-running; systemd-analyze 2>/dev/null | head -1; systemctl --failed --no-legend --plain
s "Display";      for c in /sys/class/drm/card*-*; do [ -f $c/status ] && echo "$(basename $c): $(cat $c/status) $(head -1 $c/modes 2>/dev/null)"; done
                  ls /sys/class/backlight/ 2>/dev/null | while read b; do echo "backlight $b: $(cat /sys/class/backlight/$b/brightness)/$(cat /sys/class/backlight/$b/max_brightness)"; done
s "Input";        grep -E '^N: Name=' /proc/bus/input/devices | sed 's/N: Name=//'
s "WLAN";         iw dev 2>/dev/null | grep -E 'Interface|ssid|channel|txpower'; iw dev wlan0 link 2>/dev/null | grep -E 'signal|tx bitrate|freq'
                  nmcli -t -f DEVICE,STATE,CONNECTION dev 2>/dev/null
s "DNS";          resolvectl query deb.debian.org 2>&1 | head -2
s "HTTPS";        curl -sS -o /dev/null -w 'deb.debian.org %{http_code} in %{time_total}s\n' https://deb.debian.org/ ; curl -sS -o /dev/null -w 'speedtest 10MB: %{speed_download} B/s\n' https://speed.cloudflare.com/__down?bytes=10000000
s "Time";         timedatectl show -p NTPSynchronized -p Timezone --value | paste -sd' '; date
s "mDNS/SSH";     systemctl is-active avahi-daemon ssh
s "USB";          lsusb 2>/dev/null
s "Storage";      lsblk -o NAME,SIZE,TYPE,MOUNTPOINT,MODEL; df -h / /boot/efi | tail -2
                  ls /dev/mmcblk1 >/dev/null 2>&1 && echo "microSD: present" || echo "microSD: no card / not detected"
                  echo -n "USB root read: "; dd if=/dev/sda of=/dev/null bs=1M count=200 iflag=direct 2>&1 | tail -1
                  echo -n "eMMC read (read-only): "; dd if=/dev/mmcblk0 of=/dev/null bs=1M count=200 iflag=direct 2>&1 | tail -1
s "Audio";        aplay -l 2>/dev/null | grep -E '^card' || echo "no ALSA cards"
s "Power";        for p in /sys/class/power_supply/*; do echo "$(basename $p): $(cat $p/type 2>/dev/null) status=$(cat $p/status 2>/dev/null) capacity=$(cat $p/capacity 2>/dev/null) online=$(cat $p/online 2>/dev/null) voltage_now=$(cat $p/voltage_now 2>/dev/null)"; done
s "CPU";          nproc; lscpu | grep -E 'Model name|BogoMIPS|Flags' | cut -c1-160
                  for c in /sys/devices/system/cpu/cpu[0-9]*; do echo "$(basename $c) gov=$(cat $c/cpufreq/scaling_governor 2>/dev/null) cur=$(cat $c/cpufreq/scaling_cur_freq 2>/dev/null) min=$(cat $c/cpufreq/cpuinfo_min_freq 2>/dev/null) max=$(cat $c/cpufreq/cpuinfo_max_freq 2>/dev/null)"; done
                  cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_available_frequencies 2>/dev/null
                  echo "cpuidle driver: $(cat /sys/devices/system/cpu/cpuidle/current_driver 2>/dev/null || echo none)"
s "Memory";       free -m
H=$(dirname "$(grep -l '^nct1008$' /sys/class/hwmon/hwmon*/name)")
s "Temperature";  echo "cpu=$(( $(cat $H/temp2_input)/1000 ))C board=$(( $(cat $H/temp1_input)/1000 ))C guard=$(systemctl is-active daydock-thermal) cap=$(cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_max_freq)"
s "ARMv7 binaries"; uname -m; file -L /bin/bash 2>/dev/null || od -An -tx1 -N20 /bin/bash
                  grep -o -m1 -E 'neon|vfpv4|idiva' /proc/cpuinfo | sort -u | paste -sd' '
s "Kernel errors (dmesg, prio err+)"; dmesg -l err,crit,alert,emerg | tail -25

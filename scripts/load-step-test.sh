#!/usr/bin/env bash
# Run ON the device as root: cap all cores to <kHz>, load N cores for <secs>, print temps/freq every 2 s.
# Aborts the load when CPU temp exceeds 80 C. Output is streamed so the last line survives a power cut.
#   ssh ... "sudo -S -p '' bash -s <kHz> <secs> [cores=4]" < scripts/load-step-test.sh
set -u
khz=$1; secs=$2; cores=${3:-4}; H=$(grep -l nct1008 /sys/class/hwmon/hwmon*/name | xargs dirname)
for c in /sys/devices/system/cpu/cpu[0-3]/cpufreq; do echo "$khz" > "$c/scaling_max_freq"; done
t(){ echo $(( $(cat "$H/temp$1_input") / 1000 )); }
echo "cap=$khz cores=$cores start cpu=$(t 2)C board=$(t 1)C"
stress-ng --cpu "$cores" --cpu-method matrixprod --timeout "${secs}s" --quiet &
pid=$!
while kill -0 $pid 2>/dev/null; do
  cpu=$(t 2); echo "t=${SECONDS}s cpu=${cpu}C board=$(t 1)C f0=$(cat /sys/devices/system/cpu/cpu0/cpufreq/scaling_cur_freq)"
  (( cpu > 80 )) && { kill $pid; echo "ABORT: cpu ${cpu}C > 80C"; }
  sleep 2
done
echo "done cpu=$(t 2)C"

# ADR 0001 – Bootmechanismus: UEFI + Golden Keys + Yahallo + Windows RT Boot Shim

> 2026-12-09: Gerät ist ein Surface 2 (nicht RT). Weg identisch (Golden Keys + Yahallo, UEFI v4.22.500 unterstützt; Shim kennt Surface 2).

Status: akzeptiert (2026-12-08), noch nicht auf Hardware validiert

## Kontext
Surface RT (1572) bootet nur signierten Code (Secure Boot). Optionen (Recherche 2026-12-08):

| Weg | Vorteile | Nachteile |
|---|---|---|
| **UEFI** nach Golden Keys + Yahallo | kein Zusatzgerät, Boot vom USB/eMMC, WLAN geht | ohne weitere Tricks: kein L2-Cache, kein cpuidle, keine PMIC-Regelung → langsamer, mehr Verbrauch |
| **APX / Fusée Gelée** | volle Performance, DVFS | braucht USB-A-zu-A-Kabel + x86-Linux-PC bei *jedem* Boot, laut Doku **kein WLAN** → für Appliance unbrauchbar |
| **UEFI + PayloadLoader → U-Boot** (UEFIPrivilegeEscalationPkg, im Beta-Image 11/2026) | TrustZone-Übernahme, U-Boot verwaltet L2 (PL310) | sehr neu, nur im Beta-Image mit Kernel 3.4 erprobt, kaum dokumentiert |

## Entscheidung
1. Golden Keys + Yahallo (Tegra Jailbreak USB v1.61) deaktivieren Secure Boot dauerhaft.
2. Linux-Start über `bootarm.efi` = „Windows RT Boot Shim“ aus `latest-surface-bootpkg.zip`
   (erkennt Gerät, lädt passende DTB + `zImage` + `cmdline.txt`). Ersetzt den alten UEFI-Shell/`startup.nsh`-Weg.
3. PayloadLoader→U-Boot wird **später** als Performance-Upgrade evaluiert (nur Boot-Partition tauschen).

## Konsequenzen
- Erwartet: eingeschränkte CPU-Performance (kein L2, `cpuidle.off=1`). Muss im Abnahmetest gemessen werden.
- Golden Keys verlangt Windows RT 8.1 ohne Updates nach Okt. 2016 → sonst BMR-Neuinstallation von Windows RT (löscht Windows-Daten) oder eMMC löschen.
- Yahallo ist rückgängig machbar (YahalloUndo.efi).

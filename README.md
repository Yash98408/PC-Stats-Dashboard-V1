# PC Stats Dashboard V1

Turn an old iPad into a desk display for a Windows PC. A local Python server collects readings once a second. Open the dashboard in Safari over Wi-Fi to watch your hardware, inspect frame times, control music, or launch a Desktop shortcut.

![Home page showing teal CPU and violet GPU gauges above power, memory and network readings](docs/images/home.png)

Both screenshots show the actual interface running in **demo mode**. Live mode discovers the host computer and its hardware automatically.

## The five pages

| Page | What you can do |
| --- | --- |
| **Home** | Read CPU and GPU utilization, temperature and watts at a glance. Below them are combined CPU + GPU power, RAM usage and upload/download speeds. Gauges ease between samples; dots on the history line mark measured values. |
| **Music** | See Windows media-session artwork and track information, play or pause, seek forward or backward, and adjust master or individual app volume. Browser music sessions take priority when a game starts. Available transport controls depend on the player. |
| **Gaming** | Select a process and inspect current FPS, 1% low and latest frame time. Compare FPS with peak frame-time history over 15, 30 or 60 seconds, or freeze the graphs to inspect a hitch. |
| **Apps** | Search the PC's Desktop items, see their Windows icons and launch them on the PC from a paired tablet. |
| **PC Stats** | Filter CPU, graphics, memory, storage, network, fan, logical processor, motherboard and system readings by category. |

![Gaming page showing simulated FPS and frame-time histories, process selection and graph controls](docs/images/gaming.png)

## First run on Windows 11

Install **64-bit Python 3.14** with the Windows Python launcher. Extract the repository, open PowerShell in the folder containing `server.py`, and run:

~~~powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe server.py --mock --local-only
~~~

Open **http://127.0.0.1:5000** on the PC. Demo mode provides simulated telemetry and frame data. It keeps the real Desktop inventory private and disables launch, playback and volume commands. Press **Ctrl+C** to stop.

For live data, double-click **Start Dashboard.bat** or run:

~~~powershell
.\.venv\Scripts\python.exe server.py
~~~

Keep the terminal open. On your iPad, join the same home network and open the LAN address printed at startup. In Safari, use **Share → Add to Home Screen** for a standalone view. The frontend uses local assets and requires no build step.

## Enable the features you need

**Hardware sensors.** Basic CPU, RAM, drive and network readings work through psutil. NVIDIA GPU metrics use NVML. For supported CPU temperatures, package power, fan RPM and additional GPU or board readings, run LibreHardwareMonitor as administrator, enable **Options → Remote Web Server → Run** on port **8085**, and confirm that **http://127.0.0.1:8085/data.json** opens on the PC. Keep it running. Missing sensors display `--`. System power is an estimate from CPU and GPU readings; a wall meter also measures the rest of the system. [LibreHardwareMonitor releases](https://github.com/LibreHardwareMonitor/LibreHardwareMonitor/releases)

**FPS capture.** Download the **2.6.0 x64 console executable**, create a directory named `tools` next to `server.py`, and save the executable there as `PresentMon.exe`. With the dashboard running on port **5000**, double-click **Start FPS Capture.bat** and accept the Windows elevation prompt for PresentMon. The launcher checks the pinned release checksum. Start a game, open **Gaming**, and select its process if needed. Each capture lasts up to four hours. Run the launcher again after a dashboard restart. The 1% low uses the mean duration of the slowest 1% of presented frames in the available 60-second window. [PresentMon 2.6.0 release](https://github.com/GameTechDev/PresentMon/releases/tag/v2.6.0)

**Music and app volume.** Start the dashboard as the Windows user playing the audio. An app appears in the mixer after Windows opens an audio session for it. Master volume affects the default output; an app slider changes that app's sessions. For YouTube playlist navigation in Chrome, enable Developer mode at `chrome://extensions`, choose **Load unpacked**, select `youtube-track-controls`, and reload the YouTube or YouTube Music tab. Previous/next follow the controls offered by the queue.

**Desktop pairing.** On the PC, open **http://127.0.0.1:5000/pair**. Enter the displayed code on the tablet's **Apps** page, then tap an icon. Programs and files open on the PC. Restarting the dashboard generates a new pairing code.

## Network access and troubleshooting

- **Use a trusted private LAN.** Live mode exposes hardware readings, media information and Desktop item names to devices that can reach the server. Desktop launches require pairing from a remote device; media controls are accessible on the LAN. Avoid public Wi-Fi exposure and router port forwarding. For PC-only use, pass `--local-only`.
- **Tablet cannot connect.** Test the page on the PC first. Check the active adapter's IPv4 address with `ipconfig` if a VPN changes the printed address. On a trusted Private network, an administrator can allow the dashboard port with the command below. The iPad only needs the dashboard port.
- **Gaming shows dashes.** Confirm PresentMon started successfully, the chosen process is presenting frames, and the dashboard has not restarted since capture began.
- **Music controls are dimmed.** The current app may expose audio output without publishing song metadata, seeking, or playlist controls. Test a playing track in the same Windows user session.
- **Using another dashboard port.** Pass `--port 5050` or another free port. Update the port in the firewall rule and pairing URL. The bundled FPS helper uses port 5000 by default.

~~~powershell
New-NetFirewallRule -DisplayName "PC Stats Dashboard" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 5000 -Profile Private -RemoteAddress LocalSubnet
~~~

## Customizing the interface

The five-page layout is in `static/index.html`. Edit `static/console.css` for typography, spacing and colors, `static/console.js` for gauges, animated graphs and navigation, and `static/player.js` for media controls. GitHub displays this README and its screenshots; the Windows PC runs the live dashboard.

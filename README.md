# Jellyfin Video Frame Exporter Plugin

A Jellyfin server plugin combined with a client-side player script that allows users to mark segments of playing video and export frames directly to a target directory.

## Project Structure

```text
FramesExtractor/
├── Client/
│   └── frameExporter.js        # Client-side UI & OSD integration
├── Server/
│   ├── Controllers/
│   │   └── ExportController.cs # API Endpoint for frame extraction via FFmpeg
│   ├── FramesExtractor.csproj
│   ├── Plugin.cs               # Main plugin registration
│   └── PluginConfiguration.cs  # Configurable options (directory, format, etc.)
└── .gitignore
```

## How It Works

1. **Client-Side:** The [frameExporter.js](Client/frameExporter.js) script monitors the video player. It injects "Start" and "End" buttons into the OSD controls. When clicked, it captures the current video player time. Clicking "Export Frames" opens a modal settings prompt.
2. **Server-Side:** Clicking submit in the modal issues a request to the `/FramesExtractor/Export` endpoint. The server queries the item via the library, locates the physical file, and invokes Jellyfin's system FFmpeg binary as a subprocess to perform high-speed frame extraction on the selected range.

## Setup Instructions

### Backend (Server Plugin)

1. Compile the C# library project using the dotnet SDK:
   ```bash
   dotnet build -c Release
   ```
2. Copy the resulting `FramesExtractor.dll` from the `bin/Release/net8.0` output folder into your Jellyfin server's `plugins` folder.
3. Restart the Jellyfin server.

### Frontend (Client-side script)

Paste the contents of [frameExporter.js](Client/frameExporter.js) into your Jellyfin server settings:
1. Navigate to **Dashboard > Branding**.
2. Scroll to the **Custom HTML/JS** setting.
3. Paste the code into the setting and click **Save**.

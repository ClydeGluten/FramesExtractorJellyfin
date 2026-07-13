(function() {
    'use strict';

    let startTimeMs = null;
    let endTimeMs = null;

    // Inject styles
    const style = document.createElement('style');
    style.textContent = `
        .frame-exporter-controls {
            display: flex;
            align-items: center;
            gap: 8px;
            margin: 0 10px;
        }
        .frame-exporter-btn {
            background: rgba(0, 0, 0, 0.6);
            border: 1px solid rgba(255, 255, 255, 0.2);
            color: #fff;
            padding: 6px 12px;
            border-radius: 4px;
            cursor: pointer;
            font-size: 13px;
            font-family: inherit;
            display: inline-flex;
            align-items: center;
            gap: 6px;
            transition: all 0.2s ease;
        }
        .frame-exporter-btn:hover {
            background: rgba(255, 255, 255, 0.2);
            border-color: #00a4dc;
        }
        .frame-exporter-btn.active {
            background: #00a4dc;
            border-color: #00a4dc;
            color: #fff;
        }
        
        /* Modal dialog styling */
        .fe-modal-overlay {
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.7);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 99999;
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        }
        .fe-modal {
            background: #1a1a1a;
            border: 1px solid rgba(255,255,255,0.1);
            border-radius: 8px;
            width: 400px;
            max-width: 90%;
            padding: 24px;
            box-shadow: 0 8px 32px rgba(0,0,0,0.5);
            color: #fff;
        }
        .fe-modal h3 {
            margin-top: 0;
            margin-bottom: 20px;
            color: #00a4dc;
            font-size: 18px;
        }
        .fe-form-group {
            margin-bottom: 16px;
        }
        .fe-form-group label {
            display: block;
            margin-bottom: 6px;
            font-size: 13px;
            color: #ccc;
        }
        .fe-form-group input, .fe-form-group select {
            width: 100%;
            padding: 8px 12px;
            background: #2a2a2a;
            border: 1px solid rgba(255,255,255,0.2);
            border-radius: 4px;
            color: #fff;
            font-size: 14px;
            box-sizing: border-box;
        }
        .fe-form-group input:focus, .fe-form-group select:focus {
            border-color: #00a4dc;
            outline: none;
        }
        .fe-actions {
            display: flex;
            justify-content: flex-end;
            gap: 10px;
            margin-top: 24px;
        }
        .fe-btn {
            padding: 8px 16px;
            border-radius: 4px;
            font-size: 14px;
            cursor: pointer;
            border: none;
        }
        .fe-btn-cancel {
            background: transparent;
            color: #ccc;
            border: 1px solid rgba(255,255,255,0.2);
        }
        .fe-btn-cancel:hover {
            background: rgba(255,255,255,0.1);
        }
        .fe-btn-submit {
            background: #00a4dc;
            color: #fff;
        }
        .fe-btn-submit:hover {
            background: #008cc0;
        }
        .fe-info-text {
            font-size: 12px;
            color: #888;
            margin-top: 4px;
        }
        .fe-status {
            margin-top: 10px;
            font-size: 13px;
            font-weight: 500;
        }
    `;
    document.head.appendChild(style);

    function formatTime(ms) {
        if (ms === null || isNaN(ms)) return 'Not Set';
        const totalSec = Math.floor(ms / 1000);
        const hours = Math.floor(totalSec / 3600);
        const minutes = Math.floor((totalSec % 3600) / 60);
        const seconds = totalSec % 60;
        const milliseconds = Math.floor(ms % 1000);

        const pad = (num, size = 2) => ('00' + num).slice(-size);
        return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(milliseconds, 3)}`;
    }

    function createButton(text, iconSvg, onClick) {
        const btn = document.createElement('button');
        btn.className = 'frame-exporter-btn';
        btn.innerHTML = `${iconSvg} <span>${text}</span>`;
        btn.addEventListener('click', onClick);
        return btn;
    }

    // SVGs for buttons
    const flagStartSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>`;
    const flagEndSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15"></line></svg>`;
    const exportSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>`;

    function injectOSDButtons() {
        // Look for Jellyfin OSD buttons container
        const osdButtons = document.querySelector('.videoOsd-buttons') || document.querySelector('.osd-buttons');
        if (!osdButtons) return;

        // Prevent double injection
        if (document.querySelector('.frame-exporter-controls')) return;

        const container = document.createElement('div');
        container.className = 'frame-exporter-controls';

        const btnStart = createButton('Start', flagStartSvg, () => {
            const video = document.querySelector('video');
            if (video) {
                startTimeMs = Math.floor(video.currentTime * 1000);
                btnStart.classList.add('active');
                btnStart.querySelector('span').innerText = `Start: ${formatTime(startTimeMs)}`;
                console.log(`[FrameExporter] Marked start at ${startTimeMs} ms`);
            }
        });

        const btnEnd = createButton('End', flagEndSvg, () => {
            const video = document.querySelector('video');
            if (video) {
                endTimeMs = Math.floor(video.currentTime * 1000);
                btnEnd.classList.add('active');
                btnEnd.querySelector('span').innerText = `End: ${formatTime(endTimeMs)}`;
                console.log(`[FrameExporter] Marked end at ${endTimeMs} ms`);
            }
        });

        const btnExport = createButton('Export Frames', exportSvg, () => {
            const video = document.querySelector('video');
            if (!video) {
                alert('No active video element found.');
                return;
            }
            if (startTimeMs === null || endTimeMs === null) {
                alert('Please mark both Start and End points first.');
                return;
            }
            if (endTimeMs <= startTimeMs) {
                alert('End point must be after Start point.');
                return;
            }

            showExportDialog();
        });

        container.appendChild(btnStart);
        container.appendChild(btnEnd);
        container.appendChild(btnExport);

        // Append to the middle or end of the buttons container
        osdButtons.appendChild(container);
    }

    function getItemId() {
        const video = document.querySelector('video');
        if (!video) return null;

        if (video.src) {
            const match = video.src.match(/\/Videos\/([a-f0-9\-]+)/i) || video.src.match(/\/Items\/([a-f0-9\-]+)/i);
            if (match) return match[1];
        }

        // Try parsing hash parameters
        const hash = window.location.hash;
        if (hash) {
            const params = new URLSearchParams(hash.substring(hash.indexOf('?')));
            const id = params.get('id') || params.get('itemId');
            if (id) return id;
        }

        // Try search query parameters
        const search = window.location.search;
        if (search) {
            const params = new URLSearchParams(search);
            const id = params.get('id') || params.get('itemId');
            if (id) return id;
        }

        return null;
    }

    function showExportDialog() {
        const itemId = getItemId();
        if (!itemId) {
            alert('Could not determine active media ItemId.');
            return;
        }

        // Create overlay
        const overlay = document.createElement('div');
        overlay.className = 'fe-modal-overlay';

        const defaultDir = ''; // Leave blank to fallback to default metadata directory
        
        overlay.innerHTML = `
            <div class="fe-modal">
                <h3>Export Frames Segment</h3>
                <div class="fe-form-group">
                    <label>Start Point</label>
                    <input type="text" value="${formatTime(startTimeMs)}" readonly style="background:#111; color:#888;" />
                </div>
                <div class="fe-form-group">
                    <label>End Point</label>
                    <input type="text" value="${formatTime(endTimeMs)}" readonly style="background:#111; color:#888;" />
                </div>
                <div class="fe-form-group">
                    <label>FPS (Frames Per Second)</label>
                    <select id="fe-fps">
                        <option value="1">1 (one frame per second)</option>
                        <option value="2">2 (two frames per second)</option>
                        <option value="5">5 (five frames per second)</option>
                        <option value="10">10 (ten frames per second)</option>
                        <option value="all">All frames (original fps)</option>
                    </select>
                </div>
                <div class="fe-form-group">
                    <label>Output Format</label>
                    <select id="fe-format">
                        <option value="jpg">JPEG (.jpg)</option>
                        <option value="png">PNG (.png)</option>
                    </select>
                </div>
                <div class="fe-form-group">
                    <label>Target Server Directory (Optional)</label>
                    <input type="text" id="fe-dir" placeholder="Leave empty for server default" value="${defaultDir}" />
                    <div class="fe-info-text">If left empty, files will be saved in Jellyfin's metadata folder under "Exports".</div>
                </div>
                <div id="fe-status-msg" class="fe-status" style="display:none;"></div>
                <div class="fe-actions">
                    <button class="fe-btn fe-btn-cancel" id="fe-cancel-btn">Cancel</button>
                    <button class="fe-btn fe-btn-submit" id="fe-submit-btn">Export</button>
                </div>
            </div>
        `;

        document.body.appendChild(overlay);

        const cancelBtn = overlay.querySelector('#fe-cancel-btn');
        const submitBtn = overlay.querySelector('#fe-submit-btn');
        const statusMsg = overlay.querySelector('#fe-status-msg');

        cancelBtn.addEventListener('click', () => {
            document.body.removeChild(overlay);
        });

        submitBtn.addEventListener('click', async () => {
            submitBtn.disabled = true;
            submitBtn.innerText = 'Exporting...';
            statusMsg.style.display = 'block';
            statusMsg.style.color = '#ccc';
            statusMsg.innerText = 'Requesting server to export frames...';

            const fpsVal = overlay.querySelector('#fe-fps').value;
            const formatVal = overlay.querySelector('#fe-format').value;
            const dirVal = overlay.querySelector('#fe-dir').value;

            // Fetch server API client details
            const serverAddress = window.ApiClient ? window.ApiClient.serverAddress() : window.location.origin;
            const token = window.ApiClient ? (window.ApiClient.getAccessToken() || window.ApiClient.accessToken) : '';

            const requestBody = {
                ItemId: itemId,
                StartTimeMs: startTimeMs,
                EndTimeMs: endTimeMs,
                TargetDirectory: dirVal,
                Fps: fpsVal === 'all' ? '' : fpsVal,
                Format: formatVal
            };

            try {
                const response = await fetch(`${serverAddress}/FramesExtractor/Export`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-MediaBrowser-Token': token,
                        'X-Emby-Token': token
                    },
                    body: JSON.stringify(requestBody)
                });

                if (response.ok) {
                    const result = await response.json();
                    statusMsg.style.color = '#4caf50';
                    statusMsg.innerText = `Success! Frames exported to:\n${result.targetDirectory}`;
                    submitBtn.innerText = 'Completed';
                    setTimeout(() => {
                        if (document.body.contains(overlay)) {
                            document.body.removeChild(overlay);
                        }
                    }, 4000);
                } else {
                    const text = await response.text();
                    statusMsg.style.color = '#f44336';
                    statusMsg.innerText = `Error: ${text || response.statusText}`;
                    submitBtn.disabled = false;
                    submitBtn.innerText = 'Export';
                }
            } catch (err) {
                statusMsg.style.color = '#f44336';
                statusMsg.innerText = `Network error: ${err.message}`;
                submitBtn.disabled = false;
                submitBtn.innerText = 'Export';
            }
        });
    }

    // Set up MutationObserver to detect OSD buttons presence when playback starts
    const observer = new MutationObserver((mutations) => {
        const video = document.querySelector('video');
        if (video) {
            injectOSDButtons();
        } else {
            // Video element is gone, reset states
            startTimeMs = null;
            endTimeMs = null;
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true
    });

    console.log('[FrameExporter] Extension loaded and observing DOM.');
})();

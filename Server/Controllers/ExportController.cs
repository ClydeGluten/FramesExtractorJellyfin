using System;
using System.Diagnostics;
using System.IO;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Mvc;
using MediaBrowser.Controller.Library;
using MediaBrowser.Controller.MediaEncoding;
using MediaBrowser.Controller.Configuration;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Logging;

namespace FramesExtractor.Controllers
{
    [ApiController]
    [Route("FramesExtractor")]
    public class ExportController : ControllerBase
    {
        private readonly ILibraryManager _libraryManager;
        private readonly IMediaEncoder _mediaEncoder;
        private readonly IServerConfigurationManager _serverConfigurationManager;
        private readonly IApplicationPaths _applicationPaths;
        private readonly ILogger<ExportController> _logger;

        public ExportController(
            ILibraryManager libraryManager,
            IMediaEncoder mediaEncoder,
            IServerConfigurationManager serverConfigurationManager,
            IApplicationPaths applicationPaths,
            ILogger<ExportController> logger)
        {
            _libraryManager = libraryManager;
            _mediaEncoder = mediaEncoder;
            _serverConfigurationManager = serverConfigurationManager;
            _applicationPaths = applicationPaths;
            _logger = logger;
        }

        [HttpPost("Export")]
        public async Task<IActionResult> Export([FromBody] ExportRequest request)
        {
            try
            {
                if (request == null)
                {
                    return BadRequest("Request body is null.");
                }

                if (string.IsNullOrEmpty(request.ItemId))
                {
                    return BadRequest("ItemId is required.");
                }

                if (!Guid.TryParse(request.ItemId, out var itemIdGuid))
                {
                    return BadRequest("Invalid ItemId format (must be a Guid).");
                }

                var item = _libraryManager.GetItemById(itemIdGuid);
                if (item == null)
                {
                    return NotFound($"Media item with ID {request.ItemId} not found.");
                }

                var filePath = item.Path;
                if (string.IsNullOrEmpty(filePath) || !System.IO.File.Exists(filePath))
                {
                    return BadRequest($"Physical file for media item not found or invalid: {filePath}");
                }

                // Determine target directory
                var targetDir = request.TargetDirectory;
                if (string.IsNullOrEmpty(targetDir))
                {
                    // Use DefaultTargetDirectory from configuration
                    var config = Plugin.Instance?.Configuration;
                    targetDir = config?.DefaultTargetDirectory;
                    if (string.IsNullOrEmpty(targetDir))
                    {
                        var metadataPath = _serverConfigurationManager.Configuration.MetadataPath;
                        if (string.IsNullOrEmpty(metadataPath))
                        {
                            metadataPath = Path.Combine(_applicationPaths.DataPath, "metadata");
                        }
                        targetDir = Path.Combine(metadataPath, "Exports");
                    }
                }

                // Ensure target directory exists
                try
                {
                    Directory.CreateDirectory(targetDir);
                }
                catch (Exception ex)
                {
                    return BadRequest($"Failed to create or access target directory '{targetDir}': {ex.Message}");
                }

                // Prepare FFmpeg args
                var format = request.Format;
                if (string.IsNullOrEmpty(format))
                {
                    format = Plugin.Instance?.Configuration?.DefaultFormat ?? "jpg";
                }
                format = format.TrimStart('.').ToLowerInvariant();
                if (format != "jpg" && format != "jpeg" && format != "png")
                {
                    return BadRequest("Unsupported format. Only jpg/jpeg and png are supported.");
                }

                // FPS parameter
                var fps = request.Fps;
                if (string.IsNullOrEmpty(fps))
                {
                    fps = Plugin.Instance?.Configuration?.DefaultFps ?? "1";
                }

                // Duration parameter calculation
                var startMs = request.StartTimeMs;
                var endMs = request.EndTimeMs;
                if (startMs < 0) startMs = 0;
                if (endMs <= startMs)
                {
                    return BadRequest("EndTimeMs must be greater than StartTimeMs.");
                }

                var startSec = startMs / 1000.0;
                var durationSec = (endMs - startMs) / 1000.0;

                var ffmpegPath = _mediaEncoder.EncoderPath;
                if (string.IsNullOrEmpty(ffmpegPath) || !System.IO.File.Exists(ffmpegPath))
                {
                    return StatusCode(500, $"FFmpeg executable not found at '{ffmpegPath}'.");
                }

                var timestamp = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
                var outputFilePattern = Path.Combine(targetDir, $"frame_{itemIdGuid}_{timestamp}_%05d.{format}");

                var vfArg = $"fps={fps}";
                var args = $"-y -ss {startSec.ToString(System.Globalization.CultureInfo.InvariantCulture)} -t {durationSec.ToString(System.Globalization.CultureInfo.InvariantCulture)} -i \"{filePath}\" -vf \"{vfArg}\" -qscale:v 2 \"{outputFilePattern}\"";

                _logger.LogInformation("Spawning FFmpeg to export frames. Command: {FfmpegPath} {Args}", ffmpegPath, args);

                var startInfo = new ProcessStartInfo
                {
                    FileName = ffmpegPath,
                    Arguments = args,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    RedirectStandardError = true,
                    RedirectStandardOutput = true
                };

                using var process = new Process { StartInfo = startInfo };
                
                var tcs = new TaskCompletionSource<bool>();
                process.EnableRaisingEvents = true;
                process.Exited += (sender, e) => tcs.TrySetResult(true);

                if (!process.Start())
                {
                    return StatusCode(500, "Failed to start FFmpeg process.");
                }

                var stdErrTask = process.StandardError.ReadToEndAsync();
                var stdOutTask = process.StandardOutput.ReadToEndAsync();

                await Task.WhenAny(tcs.Task, Task.Delay(60000)); // Time out after 60 seconds

                if (!process.HasExited)
                {
                    process.Kill();
                    return StatusCode(500, "FFmpeg process timed out after 60 seconds.");
                }

                var exitCode = process.ExitCode;
                var stdErr = await stdErrTask;
                
                if (exitCode != 0)
                {
                    _logger.LogError("FFmpeg failed with exit code {ExitCode}. Error: {StdErr}", exitCode, stdErr);
                    return StatusCode(500, $"FFmpeg failed with exit code {exitCode}. Details: {stdErr}");
                }

                return Ok(new ExportResponse
                {
                    Success = true,
                    Message = $"Frames exported successfully.",
                    TargetDirectory = targetDir
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error exporting frames");
                return StatusCode(500, $"Internal server error: {ex.Message}");
            }
        }
    }

    public class ExportRequest
    {
        public string ItemId { get; set; } = string.Empty;
        public long StartTimeMs { get; set; }
        public long EndTimeMs { get; set; }
        public string TargetDirectory { get; set; } = string.Empty;
        public string Fps { get; set; } = string.Empty;
        public string Format { get; set; } = string.Empty;
    }

    public class ExportResponse
    {
        public bool Success { get; set; }
        public string Message { get; set; } = string.Empty;
        public string TargetDirectory { get; set; } = string.Empty;
    }
}

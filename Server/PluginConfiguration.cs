using MediaBrowser.Model.Plugins;

namespace FramesExtractor
{
    public class PluginConfiguration : BasePluginConfiguration
    {
        public string DefaultTargetDirectory { get; set; } = string.Empty;
        public string DefaultFormat { get; set; } = "jpg";
        public string DefaultFps { get; set; } = "1";
    }
}

using System;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Plugins;
using MediaBrowser.Model.Serialization;

namespace FramesExtractor
{
    public class Plugin : BasePlugin<PluginConfiguration>
    {
        public override string Name => "Frames Extractor";

        public override Guid Id => Guid.Parse("f6b3bc4f-4d3f-4e0d-b8d2-8f1190539b7d");

        public static Plugin? Instance { get; private set; }

        public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
            : base(applicationPaths, xmlSerializer)
        {
            Instance = this;
        }
    }
}

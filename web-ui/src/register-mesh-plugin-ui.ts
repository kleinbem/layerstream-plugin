import { mount, unmount } from "svelte";
import type {
  MeshPluginUiConfigMountContext,
  MeshPluginUiContributionMountContext,
  MeshPluginUiHost,
  MeshPluginUiMountContext,
  MeshPluginUiRegistration,
} from "./host-contract";
import LayerStreamPage from "./LayerStreamPage.svelte";
import SettingsSection from "./SettingsSection.svelte";
import LogsStreamingContribution from "./components/LogsStreamingContribution.svelte";

export async function registerMeshPluginUi(
  _host: MeshPluginUiHost,
): Promise<MeshPluginUiRegistration> {
  return {
    pages: {
      streaming: ({ element, host, page }: MeshPluginUiMountContext) => {
        const app = mount(LayerStreamPage, {
          target: element,
          props: { host, page },
        });
        return { unmount: () => unmount(app) };
      },
    },
    configSections: {
      settings: ({ element, host, section }: MeshPluginUiConfigMountContext) => {
        const app = mount(SettingsSection, {
          target: element,
          props: { host, section },
        });
        return { unmount: () => unmount(app) };
      },
    },
    contributions: {
      "logs-streaming": ({ element, host, subject }: MeshPluginUiContributionMountContext) => {
        const app = mount(LogsStreamingContribution, {
          target: element,
          props: { host, subject },
        });
        return { unmount: () => unmount(app) };
      },
    },
  };
}

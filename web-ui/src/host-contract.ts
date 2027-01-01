export type MeshPluginUiAppearance = {
  readonly theme: string;
  readonly accent: string;
  readonly density: string;
  readonly panelStyle: string;
  readonly tokens: {
    readonly background: string;
    readonly foreground: string;
    readonly panel: string;
    readonly panelStrong: string;
    readonly border: string;
    readonly borderSoft: string;
    readonly accent: string;
    readonly accentInk: string;
    readonly good: string;
    readonly warn: string;
    readonly bad: string;
    readonly radius: string;
    readonly radiusLarge: string;
  };
};

export type MeshPluginUiToast = {
  readonly title: string;
  readonly description?: string;
  readonly tone?: "info" | "success" | "warning" | "error";
};

export type PluginWebUiVisibleConfigRaw = {
  readonly plugin: string;
  readonly settings: Readonly<Record<string, unknown>>;
  readonly schema?: unknown;
};

export type PluginWebUiConfigMutationRequest = {
  readonly plugin?: string;
  readonly settings?: Readonly<Record<string, unknown>>;
  readonly unset?: readonly string[];
};

export type PluginWebUiPageRaw = {
  readonly id: string;
  readonly label: string;
  readonly icon?: string;
  readonly route: string;
  readonly host_header?: boolean;
};

export type PluginWebUiConfigSectionRaw = {
  readonly id: string;
  readonly title: string;
  readonly parent_tab?: string;
};

export type PluginWebUiContributionRaw = {
  readonly id: string;
  readonly slot: "chat_message" | "logs_request";
  readonly label: string;
  readonly bundle_id: string;
  readonly entry_script: string;
};

export type MeshPluginUiContributionSubject =
  | {
      readonly slot: "chat_message";
      readonly messageId: string;
      readonly clientNonce?: string;
      readonly model?: string;
      readonly servedBy?: string;
    }
  | {
      readonly slot: "logs_request";
      readonly requestId: string;
      readonly exchangeId?: string;
    };

export type MeshPluginUiHost = {
  readonly plugin: { readonly name: string };
  readonly page: { readonly id: string; readonly label: string; readonly route: string };
  readonly appearance: MeshPluginUiAppearance;
  readonly network: {
    readonly fetchPlugin: (path: string, init?: RequestInit) => Promise<Response>;
    readonly json: (path: string, init?: RequestInit) => Promise<unknown>;
  };
  readonly config: {
    readonly visible: PluginWebUiVisibleConfigRaw;
    readonly requestMutation: (
      request: PluginWebUiConfigMutationRequest,
    ) => Promise<PluginWebUiVisibleConfigRaw>;
  };
  readonly navigation: {
    readonly navigateTo: (path: string) => void;
    readonly openPluginPage: (pageId: string) => void;
  };
  readonly notifications: {
    readonly show: (toast: MeshPluginUiToast) => void;
  };
  readonly state: {
    readonly getSnapshot: () => Readonly<Record<string, unknown>>;
    readonly update: (patch: Readonly<Record<string, unknown>>) => Readonly<Record<string, unknown>>;
    readonly subscribe: (
      subscriber: (snapshot: Readonly<Record<string, unknown>>) => void,
    ) => () => void;
  };
};

export type MeshPluginUiMountContext = {
  readonly element: HTMLElement;
  readonly host: MeshPluginUiHost;
  readonly page: PluginWebUiPageRaw;
};

export type MeshPluginUiConfigMountContext = {
  readonly element: HTMLElement;
  readonly host: MeshPluginUiHost;
  readonly section: PluginWebUiConfigSectionRaw;
};

export type MeshPluginUiContributionMountContext = {
  readonly element: HTMLElement;
  readonly host: MeshPluginUiHost;
  readonly contribution: PluginWebUiContributionRaw;
  readonly subject: MeshPluginUiContributionSubject;
};

export type MeshPluginUiMountHandle = {
  readonly unmount: () => void;
};

export type MeshPluginUiRegistration = {
  readonly pages: Readonly<
    Record<string, (ctx: MeshPluginUiMountContext) => MeshPluginUiMountHandle>
  >;
  readonly configSections?: Readonly<
    Record<string, (ctx: MeshPluginUiConfigMountContext) => MeshPluginUiMountHandle>
  >;
  readonly contributions?: Readonly<
    Record<string, (ctx: MeshPluginUiContributionMountContext) => MeshPluginUiMountHandle>
  >;
};

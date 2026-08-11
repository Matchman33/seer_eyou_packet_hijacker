module.exports = {
  lifecycle: {
    onLoad: async (ctx) => {
      ctx.log.info("封包劫持器 v1.0 已加载");
    },
    onEnable: async (ctx) => {
      ctx.log.info("封包劫持器 v1.0 已启用");
    },
    onDisable: async (ctx) => {
      ctx.log.info("封包劫持器 v1.0 已禁用");
    },
    onUnload: async (ctx) => {
      ctx.log.info("封包劫持器 v1.0 已卸载");
    },
    onOpen: async (ctx) => {
      await ctx.ui.openPage("home");
    },
  },

  commands: {
    openPage: async (ctx) => ctx.ui.openPage("home"),
    reload: async (ctx, payload) => {
      if (payload?.windowId) ctx.ui.reload(payload.windowId);
    },
    toggleDevTools: async (ctx, payload) => {
      if (payload?.windowId) ctx.ui.toggleDevTools(payload.windowId);
    },
  },
};

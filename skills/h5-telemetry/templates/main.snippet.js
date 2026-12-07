/**
 * 全局埋点入口片段 —— 复制到工程 src/main.js
 *
 * 依赖：@m7/h5-core >= 0.0.59
 * 位置：必须在 new Vue(...) 之前、业务组件注册之前，每个工程只注册一次。
 *
 * 租户 / 数据集编码默认取原生登录下发的 localStorage.user_info：
 *   cTenCode      ← user_info.cTenantCode
 *   cDataSetCode  ← user_info.cAccountID
 * 工程一般不用传；只有项目 / 客户另有约定时才覆盖。
 */
import { TelemetryPlugin } from '@m7/h5-core';

Vue.use(TelemetryPlugin, {
  // 多工程共用一个上报源时靠它区分来源
  project: require('../package.json').name,
  // 用于上报 routePath / routeName
  router,

  // 可选：覆盖默认的 user_info.cTenantCode / user_info.cAccountID
  // tenantCode: 'Z1',
  // dataSetCode: 'D1',

  // 可选：每条埋点都带的固定字段
  // extra: { appVersion: process.env.VUE_APP_VERSION, clientType: 'pad' },

  // 可选：发送前钩子（采样 / 脱敏），返回 false 丢弃
  // beforeSend: (payload) => payload,
});

/**
 * 注意：登录完成前 user_info 不存在，这段时间的异常会被跳过（不会用空租户上报），
 * 登录后自动恢复正常，无需额外代码。
 */

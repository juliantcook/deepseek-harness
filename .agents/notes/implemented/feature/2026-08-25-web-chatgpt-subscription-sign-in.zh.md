# Agent Note: Web 自主管理的 ChatGPT 订阅登录

Status: implemented

[English](2026-08-25-web-chatgpt-subscription-sign-in.md) | 中文

## Problem

pi-ai 适配器已经能够取得并刷新 ChatGPT OAuth grant，但 Web 模型页只能配置 API 密钥 profile。因此，只有 ChatGPT 订阅的 Web 用户无法通过受支持的流程使用 Codex；复用 Codex CLI 缓存则会让运行环境依赖另一个程序的私有存储和生命周期。

## Decision

Web bundle 挂载中立的 authorization 服务，并通过由请求所有的 API proxy stream 暴露已注册 flow。可配置提供方目录把 `openai-codex` 与其 credential record key 关联；模型页只依据该元数据渲染登录，因此不包含协议知识。

每个浏览器请求拥有一次尝试的 notice 与 prompt。prompt frame 使用现有的关联响应通道；取消操作只停止该 stream 实际取得的尝试。started、settled 与 credential-record 事件只会转发到回环 Host 下行，使本机其他标签页刷新状态，但不能加入对话或代替所有者回答；trusted-host 连接不会收到 credential key 或登录活动。secret 不会进入 frame、日志、settings 或提供方元数据。

模型卡片从点击手势预先打开标签页，在 flow 提供 URL 时跳转，并始终把 URL 显示为备用链接。授权成功后自动写入提供方 profile。断开只删除运行环境自己的 grant，保留 profile。刷新或关闭发起页面会取消其进程内尝试。

## Alternatives considered

**读取 Codex CLI credential 缓存。** 拒绝采用，因为缓存位置、格式、签发状态和刷新锁属于另一个应用。共享缓存会让任一应用的退出登录或升级在没有明确运行环境生命周期的情况下影响另一方。

**把 `codex login` 作为子进程运行。** 拒绝采用，因为终端解析无法承载中立的 prompt 词汇、证明提交了哪份 credential，也无法提供由浏览器所有的取消和跨标签页状态。

**在模型组件中直接实现 ChatGPT OAuth。** 拒绝采用，因为协议交换和 token 刷新已经属于 pi-ai flow。UI 只渲染 authorization notice 与 prompt，不了解 OAuth endpoint 或 grant 字段。

**断开时删除提供方 profile。** 拒绝采用，因为连接状态与模型配置具有不同生命周期。保留 profile 可明确支持重新连接，并保留模型设置。

## Verification

API proxy 测试覆盖列表、notice 与 prompt stream、关联响应、已观察的 credential 提交、脱敏状态、断开和保留的 flow 注册。fixture 客户端通过其进程内载体消费同一 authorization stream。模型 store 与组件测试在现有 API-key 提供方旁覆盖 authorization 目录 join。组装后的 Web 模型场景检查真实 bundle 会把 `openai-codex` 加入提供方选择器。

## Consequences

ChatGPT 订阅用户无需 OpenAI API 密钥或 Codex CLI 依赖，即可从 Web UI 启用 Codex。运行环境拥有独立的可续期 grant 及退出登录语义。authorization 尝试仍由页面所有且仅存在于进程中，因此导航会有意放弃它，并要求重新开始。其他交互式提供方可以注册新的 flow 并公布其 credential key，复用同一 API 和卡片词汇。

---
description: "子智能体目录整理的浏览器端：挂载客户端子智能体行隐藏控件所调用的 Remote。"
kind: "package-reference"
---

# @deepseek-ai/dsh-client-ui-subagent-catalog-curation

[English](README.md) | 中文

## 概述

本包为浏览器挂载 `subagentCatalogCuration` Remote。它服务的行控件位于[子智能体包](../../client/ui-subagent/README.zh.md)：Session 面板中每个子智能体行上的隐藏按钮。没有本包时 Remote 命名空间不存在，行上只保留打开控件，发现叠加层保持为空。

## 目录

- [使用本包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与待办](#known-limitations-and-deferred-work)
- [开发注记](#dev-note)

-----

<a id="use-this-package"></a>
## 使用本包

本包是此 fork 私有包。用 `pnpm dsh web --patch packages/experimental/subagent-catalog-curation/cordis.patch.yml` 启用，该文件把它插到对应的 [Host 服务](../subagent-catalog-curation/README.zh.md) 旁边。它没有配置字段。

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现内部细节 —— 点击展开</summary>

插件挂载生成的 `subagentCatalogCuration` Remote，并保持到插件生命周期结束。客户端 context 随后带有 `remote.subagentCatalogCuration` 命名空间；`@deepseek-ai/dsh-client-ui-subagent` 注入它，并在行的隐藏控件里调用 `setVisibility(parent, child, true)`。

| 源码 | 内容 |
|---|---|
| [`src/client/index.ts`](src/client/index.ts) | 客户端插件入口，绑定生成的 Remote 描述符 |
| [`src/client/mount.ts`](src/client/mount.ts) | Remote 挂载及其释放函数 |

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [子智能体目录整理](../subagent-catalog-curation/README.zh.md) —— 记录隐藏请求的 Host 服务。
- [子智能体包](../../client/ui-subagent/README.zh.md) —— 暴露该控件的 Session 面板行。

<a id="model-experience"></a>
## 模型体验

间接地，通过 Host 的子智能体目录整理服务：隐藏请求以 Remote 调用到达该服务，由它记录，并拥有模型可见的 `list_agents` 列表。

#### KV Cache 影响

独立。挂载 Remote 不产生模型请求；Host 服务拥有记录和之后的列表。

## 已知限制与待办

<a id="known-limitations-and-deferred-work"></a>

- **只负责挂载** —— 本包不贡献自己的 UI；控件及其失败状态属于子智能体行。
- **父级必须在线** —— 隐藏嵌套行需要嵌套的父级是在线 Agent。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>供维护者的工作上下文 —— 点击展开</summary>

无。

</details>

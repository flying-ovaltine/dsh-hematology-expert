/**
 * 血液病学专家（DeepSeek Harness 插件）—— Host 半边。
 *
 * 只做一件事：把「知识载荷」
 *   resources/skills/hematology-expert/SKILL.md
 * 注册成 DSH 技能，让桌面端与 DSH-GO 手机端都能调用这套血液病判读、决策、进展与综述撰写规则。
 *
 * 运行时零依赖：宿主不把 @deepseek-ai/* 装进 profile，所以只写 import type。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
export const name = 'hematology-expert-workbench';
/** 只声明真正会用到的服务；知识载荷与 references 全部随包分发，不依赖外部接口。 */
export const inject = ['skills'];
/** 技能名。 */
export const SKILL_NAME = 'hematology-expert';
const packageRoot = fileURLToPath(new URL('..', import.meta.url));
const skillDir = join(packageRoot, 'resources', 'skills', SKILL_NAME);
/** 从 SKILL.md 的 frontmatter 里取单行字段。 */
function frontmatterField(text, key) {
    const head = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---/.exec(text.replace(/^\uFEFF/, ''));
    if (head === null)
        return '';
    const line = new RegExp(`^${key}:[ \\t]*(.*)$`, 'm').exec(head[1] ?? '');
    if (line === null)
        return '';
    return (line[1] ?? '').trim().replace(/^["']|["']$/g, '');
}
/** 去掉 frontmatter，只留正文。 */
function skillBody(text) {
    const match = /^---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*\r?\n?/.exec(text.replace(/^\uFEFF/, ''));
    return match === null ? text : text.slice(match[0].length).trimStart();
}
/** 插件主体：注册技能；任何一步失败只告警，绝不弄崩宿主启动。 */
export function apply(ctx) {
    const warn = (message) => {
        ctx.logger?.warn?.(message);
    };
    let dispose;
    try {
        const raw = readFileSync(join(skillDir, 'SKILL.md'), 'utf8');
        const description = frontmatterField(raw, 'description');
        const content = skillBody(raw);
        if (description === '' || content === '') {
            warn('[hematology] SKILL.md 的 frontmatter 不完整，技能未注册');
        }
        else if (ctx.skills === undefined || typeof ctx.skills.register !== 'function') {
            warn('[hematology] 宿主没有 skills 服务，技能未注册');
        }
        else {
            dispose = ctx.skills.register({
                name: SKILL_NAME,
                description,
                content,
                resourceBase: { kind: 'directory', path: skillDir },
                source: 'runtime',
            });
        }
    }
    catch (error) {
        warn(`[hematology] 技能加载失败：${error instanceof Error ? error.message : String(error)}`);
    }
    ctx.on?.('dispose', () => {
        try {
            dispose?.();
        }
        catch {
            // 卸载阶段不再上抛。
        }
    });
}

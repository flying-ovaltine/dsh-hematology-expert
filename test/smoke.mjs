/**
 * 自检：node --test test/smoke.mjs
 * 用假 Context 验证 Host 半边：技能是否注册、内容是否就是知识载荷、缺失服务时不崩。
 */

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const plugin = await import('../lib/index.js')

function fakeContext() {
  const skills = []
  const warns = []
  const ctx = {
    skills: { register(skill) { skills.push(skill); return () => {} } },
    get() { return undefined },
    on() {},
    logger: { warn(m) { warns.push(m) } },
  }
  return { ctx, skills, warns }
}

test('注册技能：名字、正文、资源目录都正确', () => {
  const { ctx, skills } = fakeContext()
  plugin.apply(ctx)
  assert.equal(skills.length, 1)
  const skill = skills[0]
  assert.equal(skill.name, 'hematology-expert')
  assert.ok(skill.description.length > 40)
  assert.ok(skill.content.length > 1000)
  assert.equal(skill.resourceBase.kind, 'directory')
  assert.ok(skill.resourceBase.path.endsWith(join('resources', 'skills', 'hematology-expert')))
  assert.equal(skill.source, 'runtime')
})

test('知识载荷完整：四层证据链、急症红线、双体系、CSCO2026 都在', () => {
  const { ctx, skills } = fakeContext()
  plugin.apply(ctx)
  const body = skills[0].content
  for (const needle of [
    '四层证据链', '形态层', '表型层', '遗传分子层', '临床层',
    '疑诊 APL', '疑诊 TTP', '粒缺伴发热',
    'WHO 第5版', 'ICC 2022',
    '2026 CSCO', 'Glofit-GemOx', '伊吡诺司他',
    '不做最终诊断', '不开处方', '反证',
    '综述撰写', '路径 C', '13-review-writing', '落笔前强制核实', '交付前忠实性核对',
  ]) {
    assert.ok(body.includes(needle), `缺少：${needle}`)
  }
  assert.ok(!body.includes('undefined'))
})

test('十三份 references 齐全，综述规范含关键规则', () => {
  const refDir = join(root, 'resources', 'skills', 'hematology-expert', 'references')
  const files = [
    '01-cbc-and-smear.md', '02-marrow-morphology.md', '03-flow-cytometry.md',
    '04-ihc-and-molecular.md', '05-diagnostic-thresholds.md', '06-guideline-index.md',
    '07-writing-verification-delivery.md', '08-frontier-evidence.md',
    '09-coverage-ledger.md', '10-library-catalog.md', '11-ima-retrieval-playbook.md',
    '12-approval-reimbursement-ledger.md', '13-review-writing.md',
  ]
  for (const f of files) {
    assert.ok(existsSync(join(refDir, f)), `缺少底本：${f}`)
  }
  const review = readFileSync(join(refDir, '13-review-writing.md'), 'utf8')
  for (const needle of ['治疗位置', '最新版指南', '250 字', 'media_id', 'C481S', '缩略语']) {
    assert.ok(review.includes(needle), `综述规范缺少：${needle}`)
  }
})

test('缺少 skills 服务时只告警，不抛错', () => {
  const warns = []
  const ctx = { get() {}, on() {}, logger: { warn(m) { warns.push(m) } } }
  assert.doesNotThrow(() => plugin.apply(ctx))
  assert.ok(warns.some(w => w.includes('没有 skills 服务')))
})

test('frontmatter 解析：description 不带引号残留', () => {
  const { ctx, skills } = fakeContext()
  plugin.apply(ctx)
  assert.ok(!skills[0].description.startsWith('"'))
  assert.ok(!skills[0].description.includes('description_zh'))
})

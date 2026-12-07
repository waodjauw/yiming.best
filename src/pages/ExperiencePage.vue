<script setup lang="ts">
import { skills } from '../data/profile'
import { useSeo } from '../composables/useSeo'

useSeo({
  title: '经历',
  description: '卢一铭的经历：杭州炫视科技前端开发实习（2026.08–2026.11）、石家庄财经职业学院计算机应用技术、河北省 Web 技术技能大赛三等奖、1+X Web 前端开发证书。',
  path: '/experience',
})
</script>

<template>
  <div class="page">
    <div class="container container--narrow">
      <header class="page-head">
        <h1>经历</h1>
        <p>实习、教育、获奖和证书。项目经历见<RouterLink to="/projects">项目</RouterLink>页。</p>
      </header>

      <section class="block" aria-labelledby="exp-work">
        <h2 id="exp-work" class="block__title">实习</h2>
        <article class="entry">
          <header class="entry__head">
            <h3>杭州炫视科技有限公司 · 前端开发实习生</h3>
            <p class="entry__time">2026.08 – 2026.11</p>
          </header>
          <p class="entry__sub">通信终端管理 App（Pad 端）· Vue 3 + TypeScript + Vite + Element Plus + Tailwind CSS</p>
          <ul class="entry__list">
            <li>面向通信终端现场部署的配置应用：现场人员按分步引导完成工作模式选择、入网参数配置与结果确认。</li>
            <li>负责开通引导、参数配置、状态查看三类页面的开发，接入二级路由与顶部 / 底部导航。</li>
            <li>基于 Element Plus 表单实现 IP、子网掩码、路由转发等网络参数的录入、规则校验与提交后回显。</li>
            <li>与后端联调接口字段，处理参数分组切换、提交校验与数据回显；参数页样式迁移到 Tailwind CSS 并适配窄屏。</li>
            <li>使用 Git 分支 + PR 提交代码，按 Code Review 意见修改后合入。</li>
          </ul>
          <p class="entry__note">公司项目的代码和界面不公开，这里只做文字介绍。</p>
        </article>
      </section>

      <section class="block" aria-labelledby="exp-edu">
        <h2 id="exp-edu" class="block__title">教育</h2>
        <article class="entry">
          <header class="entry__head">
            <h3>石家庄财经职业学院 · 计算机应用技术</h3>
            <p class="entry__time">2024.09 – 2027.06</p>
          </header>
        </article>
      </section>

      <section class="block" aria-labelledby="exp-awards">
        <h2 id="exp-awards" class="block__title">获奖与证书</h2>
        <ul class="entry__list entry__list--plain">
          <li><strong>2026 年河北省 Web 技术技能大赛</strong> 三等奖</li>
          <li><strong>1+X Web 前端开发职业技能等级证书</strong></li>
        </ul>
      </section>

      <section class="block" aria-labelledby="exp-skills">
        <h2 id="exp-skills" class="block__title">技能</h2>
        <dl class="skills">
          <div v-for="skill in skills" :key="skill.group">
            <dt>{{ skill.group }}</dt>
            <dd>{{ skill.items }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>

<style scoped>
.block + .block {
  margin-top: clamp(36px, 6vw, 56px);
}

.block__title {
  font-size: 15px;
  font-weight: 600;
  color: var(--accent);
  letter-spacing: 0.06em;
  margin-bottom: 14px;
}

.entry__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
}

.entry__head h3 {
  font-size: 19px;
}

.entry__time {
  color: var(--text-faint);
  font-size: 15px;
  font-variant-numeric: tabular-nums;
}

.entry__sub {
  margin-top: 6px;
  color: var(--text-muted);
  font-size: 15px;
}

.entry__list {
  margin: 14px 0 0;
  padding-left: 1.3em;
  display: grid;
  gap: 6px;
}

.entry__list--plain {
  margin-top: 0;
}

.entry__note {
  margin-top: 12px;
  font-size: 14px;
  color: var(--text-faint);
}

.skills {
  margin: 0;
  display: grid;
  gap: 14px;
}

.skills dt {
  font-weight: 600;
}

.skills dd {
  margin: 2px 0 0;
  color: var(--text-muted);
  font-size: 15px;
}
</style>

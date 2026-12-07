<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import ProjectCard from '../components/ProjectCard.vue'
import PostList from '../components/PostList.vue'
import { projects } from '../data/projects'
import { posts } from '../data/posts'
import { skills } from '../data/profile'
import { EMAIL, GITHUB_URL, SITE_DESCRIPTION } from '../site'
import { useSeo } from '../composables/useSeo'

useSeo({ title: '', description: SITE_DESCRIPTION, path: '/', type: 'profile' })
</script>

<template>
  <div class="page">
    <div class="container">
      <section class="hero" aria-labelledby="hero-title">
        <p class="eyebrow">全栈开发（偏前端）</p>
        <h1 id="hero-title" class="hero__title">你好，我是卢一铭。</h1>
        <div class="hero__intro">
          <p>
            我做 Web 应用，前端用 Vue 3、React 和 TypeScript，界面和响应式布局习惯自己手写 CSS；后端用
            Node.js（Express、NestJS），数据库用 PostgreSQL + Prisma。
          </p>
          <p>
            2026 年 8 月到 11 月，我在杭州炫视科技做前端开发实习。此外独立做了三个项目：接入大模型的任务管理系统
            TaskFlow、Web + 安卓双端的饮食热量记录 HealthPlan、中英双语的健身动作百科 ExerPedia，代码都在 GitHub
            上。开发中我会用 Claude Code、Codex 辅助拆需求、写代码和测试。
          </p>
          <p>现在正在找全栈开发（偏前端）的工作，欢迎联系。</p>
        </div>
        <div class="hero__actions">
          <a class="btn btn--primary" :href="`mailto:${EMAIL}`">
            <AppIcon name="mail" />
            {{ EMAIL }}
          </a>
          <a class="btn" :href="GITHUB_URL" rel="noopener">
            <AppIcon name="github" />
            GitHub
          </a>
          <RouterLink class="btn" to="/contact">给我留言</RouterLink>
        </div>
      </section>

      <section class="section" aria-labelledby="home-projects">
        <div class="section-head">
          <h2 id="home-projects">项目</h2>
          <RouterLink to="/projects">全部项目</RouterLink>
        </div>
        <div class="project-grid">
          <ProjectCard v-for="project in projects" :key="project.slug" :project="project" />
        </div>
      </section>

      <section class="section" aria-labelledby="home-posts">
        <div class="section-head">
          <h2 id="home-posts">文章</h2>
          <RouterLink to="/blog">全部文章</RouterLink>
        </div>
        <PostList :posts="posts" />
      </section>

      <section class="section" aria-labelledby="home-skills">
        <div class="section-head">
          <h2 id="home-skills">技能</h2>
          <RouterLink to="/experience">实习与教育经历</RouterLink>
        </div>
        <dl class="skills">
          <div v-for="skill in skills" :key="skill.group" class="skills__row">
            <dt>{{ skill.group }}</dt>
            <dd>{{ skill.items }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>

<style scoped>
.hero {
  max-width: 760px;
  padding-top: clamp(8px, 3vw, 32px);
}

.hero__title {
  font-size: clamp(32px, 7vw, 52px);
  letter-spacing: 0.02em;
}

.hero__intro {
  margin-top: 20px;
  display: grid;
  gap: 12px;
  color: var(--text-muted);
  font-size: clamp(16px, 2.2vw, 18px);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 28px;
}

.project-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 960px) {
  .project-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {
  .project-grid {
    grid-template-columns: 1fr;
  }
}

.skills {
  margin: 0;
  display: grid;
  gap: 0;
}

.skills__row {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: 16px;
  padding: 14px 0;
  border-top: 1px solid var(--border);
}

.skills__row:last-child {
  border-bottom: 1px solid var(--border);
}

.skills dt {
  font-weight: 600;
}

.skills dd {
  margin: 0;
  color: var(--text-muted);
  font-size: 15px;
}

@media (max-width: 620px) {
  .skills__row {
    grid-template-columns: 1fr;
    gap: 4px;
  }
}
</style>

<script setup lang="ts">
import ProjectCard from '../components/ProjectCard.vue'
import { projects } from '../data/projects'
import { useSeo } from '../composables/useSeo'

useSeo({
  title: '项目',
  description: '卢一铭独立开发的三个项目：TaskFlow 智能任务管理系统、HealthPlan 饮食热量记录、ExerPedia 健身动作百科。',
  path: '/projects',
})
</script>

<template>
  <div class="page">
    <div class="container">
      <header class="page-head">
        <h1>项目</h1>
        <p>三个都是个人项目，从设计、开发到部署由我独立完成，源码都在 GitHub 上公开。</p>
      </header>
      <div class="project-list">
        <ProjectCard
          v-for="(project, i) in projects"
          :key="project.slug"
          :project="project"
          :index="i"
          heading-level="h2"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.project-list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 960px) {
  .project-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 620px) {
  .project-list {
    grid-template-columns: 1fr;
  }
}
</style>

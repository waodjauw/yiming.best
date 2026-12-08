<script setup lang="ts">
import AppIcon from '../components/AppIcon.vue'
import ContactForm from '../components/ContactForm.vue'
import { EMAIL, GITHUB_URL } from '../site'
import { useSeo } from '../composables/useSeo'

useSeo({
  title: '联系',
  description: `联系卢一铭：邮箱 ${EMAIL}，或在这里直接留言。`,
  path: '/contact',
})
</script>

<template>
  <div class="page">
    <div class="container container--narrow">
      <header class="page-head">
        <h1>联系</h1>
        <p>工作机会、项目问题或者技术交流都欢迎。发邮件最直接，也可以在下面留言，我会通过邮件回复。</p>
      </header>

      <ul class="channels">
        <li>
          <a class="card channel" :href="`mailto:${EMAIL}`" data-allow-mismatch>
            <AppIcon name="mail" />
            <span>
              <strong>邮箱</strong>
              <span class="channel__value">{{ EMAIL }}</span>
            </span>
          </a>
        </li>
        <li>
          <a class="card channel" :href="GITHUB_URL" rel="noopener">
            <AppIcon name="github" />
            <span>
              <strong>GitHub</strong>
              <span class="channel__value">github.com/waodjauw</span>
            </span>
          </a>
        </li>
      </ul>

      <section class="form-section" aria-labelledby="contact-form-title">
        <h2 id="contact-form-title">留言</h2>
        <ContactForm />
      </section>
    </div>
  </div>
</template>

<style scoped>
.channels {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

@media (max-width: 560px) {
  .channels {
    grid-template-columns: 1fr;
  }
}

.channel {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  color: var(--text);
}

.channel:hover {
  text-decoration: none;
  border-color: var(--accent);
  color: var(--accent);
}

.channel > span {
  display: grid;
}

.channel__value {
  color: var(--text-muted);
  font-size: 15px;
  word-break: break-all;
}

.form-section {
  margin-top: clamp(36px, 6vw, 56px);
}

.form-section h2 {
  font-size: 22px;
  margin-bottom: 16px;
}
</style>

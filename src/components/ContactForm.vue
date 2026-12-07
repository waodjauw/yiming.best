<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { LIMITS, charLength, validateContact, type ContactField } from '../../shared/contact'
import { EMAIL } from '../site'

type Status = 'idle' | 'sending' | 'success' | 'error' | 'limited'

const form = reactive({ name: '', email: '', message: '', website: '' })
const errors = ref<Partial<Record<ContactField, string>>>({})
const status = ref<Status>('idle')
const feedback = ref('')

const messageLength = computed(() => charLength(form.message.trim()))

async function submit() {
  if (status.value === 'sending') return

  // 先在浏览器里用和后端同一套规则校验一遍，省一次请求
  const result = validateContact(form)
  if (!result.ok) {
    errors.value = result.errors
    status.value = 'idle'
    feedback.value = ''
    return
  }
  errors.value = {}
  status.value = 'sending'
  feedback.value = ''

  try {
    const res = await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...result.data, website: form.website }),
    })
    const body = (await res.json().catch(() => ({}))) as {
      ok?: boolean
      error?: string
      fields?: Partial<Record<ContactField, string>>
    }

    if (res.ok && body.ok) {
      status.value = 'success'
      feedback.value = '留言已发送，我会尽快通过邮件回复你。'
      form.name = ''
      form.email = ''
      form.message = ''
    } else if (res.status === 429) {
      status.value = 'limited'
      feedback.value = body.error ?? '留言太频繁了，请稍后再试。'
    } else {
      status.value = 'error'
      errors.value = body.fields ?? {}
      feedback.value = body.error ?? `发送失败（${res.status}），请稍后再试，或直接发邮件到 ${EMAIL}。`
    }
  } catch {
    status.value = 'error'
    feedback.value = `网络出错了，请稍后再试，或直接发邮件到 ${EMAIL}。`
  }
}
</script>

<template>
  <form class="contact-form" novalidate @submit.prevent="submit">
    <div class="field">
      <label for="cf-name">称呼</label>
      <input
        id="cf-name"
        v-model="form.name"
        name="name"
        type="text"
        autocomplete="name"
        :maxlength="LIMITS.nameMax"
        :aria-invalid="!!errors.name"
        :aria-describedby="errors.name ? 'cf-name-error' : undefined"
        required
      />
      <p v-if="errors.name" id="cf-name-error" class="field__error">{{ errors.name }}</p>
    </div>

    <div class="field">
      <label for="cf-email">邮箱</label>
      <input
        id="cf-email"
        v-model="form.email"
        name="email"
        type="email"
        autocomplete="email"
        inputmode="email"
        :aria-invalid="!!errors.email"
        :aria-describedby="errors.email ? 'cf-email-error' : 'cf-email-hint'"
        required
      />
      <p v-if="errors.email" id="cf-email-error" class="field__error">{{ errors.email }}</p>
      <p v-else id="cf-email-hint" class="field__hint">只用来回复你，不会公开。</p>
    </div>

    <div class="field">
      <label for="cf-message">留言</label>
      <textarea
        id="cf-message"
        v-model="form.message"
        name="message"
        rows="6"
        :aria-invalid="!!errors.message"
        :aria-describedby="errors.message ? 'cf-message-error cf-message-count' : 'cf-message-count'"
        required
      />
      <div class="field__row">
        <p v-if="errors.message" id="cf-message-error" class="field__error">{{ errors.message }}</p>
        <p
          id="cf-message-count"
          class="field__count"
          :class="{ 'is-over': messageLength > LIMITS.messageMax }"
        >
          {{ messageLength }} / {{ LIMITS.messageMax }}
        </p>
      </div>
    </div>

    <!-- 蜜罐：对真人隐藏（屏幕阅读器也读不到），自动填表的脚本往往会把它填上 -->
    <div class="honeypot" aria-hidden="true">
      <label for="cf-website">网站（请留空）</label>
      <input id="cf-website" v-model="form.website" name="website" type="text" tabindex="-1" autocomplete="off" />
    </div>

    <div class="actions">
      <button type="submit" class="btn btn--primary" :disabled="status === 'sending'">
        {{ status === 'sending' ? '发送中…' : '发送留言' }}
      </button>
    </div>

    <p
      v-if="feedback"
      class="feedback"
      :class="`feedback--${status}`"
      :role="status === 'success' ? 'status' : 'alert'"
    >
      {{ feedback }}
    </p>
  </form>
</template>

<style scoped>
.contact-form {
  display: grid;
  gap: 18px;
}

.field {
  display: grid;
  gap: 6px;
}

label {
  font-weight: 600;
  font-size: 15px;
}

input,
textarea {
  width: 100%;
  font: inherit;
  font-size: 16px; /* 小于 16px 时 iOS 聚焦会自动放大页面 */
  color: var(--text);
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px 12px;
  min-height: 44px;
}

textarea {
  resize: vertical;
  line-height: 1.7;
}

input:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 0;
  border-color: var(--accent);
}

[aria-invalid='true'] {
  border-color: var(--danger);
}

.field__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.field__error {
  color: var(--danger);
  font-size: 14px;
}

.field__hint,
.field__count {
  color: var(--text-faint);
  font-size: 14px;
}

.field__count {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.field__count.is-over {
  color: var(--danger);
}

.honeypot {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}

.feedback {
  padding: 12px 14px;
  border-radius: var(--radius-sm);
  font-size: 15px;
}

.feedback--success {
  background: var(--success-soft);
  color: var(--success);
}

.feedback--error {
  background: var(--danger-soft);
  color: var(--danger);
}

.feedback--limited {
  background: var(--warning-soft);
  color: var(--warning);
}
</style>

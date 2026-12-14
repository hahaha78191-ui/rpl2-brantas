<script setup lang="ts">
import { classInfo } from '@/data/classData'
</script>

<template>
  <footer class="footer">
    <div class="container footer-inner">
      <div>
        <strong>{{ classInfo.fullName }}</strong>
        <p class="footer-note">{{ classInfo.school }} • {{ classInfo.academicYear }}</p>
      </div>
      <p class="footer-note">Dibuat dengan Vue 3 + GSAP</p>
    </div>
  </footer>
</template>

<style scoped>
.footer {
  border-top: 1px solid var(--border);
  padding: 2rem 0;
  margin-top: 2rem;
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
}

.footer-note {
  margin: 0.25rem 0 0;
  font-size: 0.88rem;
  color: var(--text-muted);
}
</style>

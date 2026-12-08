<template>
  <span class="sub-title">
    Максимальный размер одного файла: {{ maxSizeValue }}{{ maxSizeUnit }}
  </span>
</template>

<script setup lang="ts">
import {
  MAX_SIZE_FILE_VALUE,
  MAX_SIZE_FILE_UNIT,
} from 'src/constants/aidocFiles';

interface IAttachmentsInfoProps {
  maxSizeValue?: number;
  maxSizeUnit?: string;
}

withDefaults(defineProps<IAttachmentsInfoProps>(), {
  maxSizeValue: MAX_SIZE_FILE_VALUE,
  maxSizeUnit: MAX_SIZE_FILE_UNIT,
});
</script>

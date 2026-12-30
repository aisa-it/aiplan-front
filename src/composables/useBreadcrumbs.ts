import { createSharedComposable } from '@vueuse/core'
import { computed, onScopeDispose, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, type RouteLocationRaw } from 'vue-router'
import type { DtoIssue } from '@aisa-it/aiplan-api-ts/src/data-contracts'
import { isAidocRoute } from '@/modules/aidoc/model/aidoc-route'
import { formatProjectEmoji } from '@/modules/projects/model/project-emoji'
import { getProjectRoute } from '@/modules/projects/model/project-routes'
import { useProjectStore } from '@/stores/project-store'
import { useUserStore } from '@/stores/user-store'
import { useWorkspaceStore } from '@/stores/workspace-store'
import { getUrlFile } from '@/utils/helpers'
import { getStringParam } from '@/utils/object'
import { issueRoute } from '@/modules/issues/model/issue-route'

export type BreadcrumbItem = {
  title: string
  to?: RouteLocationRaw
  icon?: 'home' | 'profile' | 'settings' | 'aidoc'
  image?: string
  imageSize?: number
  emoji?: string
  onClickCapture?: (event: MouseEvent) => void
}

const useAidocDocumentTitle = createSharedComposable(() => shallowRef<string>())

type IssueBreadcrumbSource = () => {
  workspace: string
  project: string
  issueKey: string
  issue?: DtoIssue
  projectIdentifier?: string
  issueNumber?: string
  close?: () => void
} | undefined

const useIssueBreadcrumbState = createSharedComposable(() => ({
  page: shallowRef<IssueBreadcrumbSource>(),
  preview: shallowRef<IssueBreadcrumbSource>(),
}))

export function useIssueBreadcrumb(source: IssueBreadcrumbSource, mode: 'page' | 'preview' = 'page') {
  const active = useIssueBreadcrumbState()[mode]
  active.value = source
  onScopeDispose(() => {
    if (active.value === source) active.value = undefined
  })
}

function appendIssueBreadcrumbs(
  trail: BreadcrumbItem[], workspace: string, issue?: DtoIssue, projectIdentifier?: string, fallbackTitle?: string,
) {
  const identifier = issue?.project_detail?.identifier || projectIdentifier
  const parent = issue?.parent_detail
  if (identifier && parent?.sequence_id != null) {
    trail.push({ title: `${identifier}-${parent.sequence_id}`, to: issueRoute(workspace, identifier, parent.sequence_id) })
  }
  const title = identifier && issue?.sequence_id != null ? `${identifier}-${issue.sequence_id}` : fallbackTitle
  if (title) trail.push({ title })
}

const useSprintBreadcrumbState = createSharedComposable(() =>
  shallowRef<{ workspace: string; sprint: string; getTitle: () => string | undefined }>(),
)

export function useSprintBreadcrumb(workspace: string, sprint: string, getTitle: () => string | undefined) {
  const active = useSprintBreadcrumbState()
  const source = { workspace, sprint, getTitle }
  active.value = source
  onScopeDispose(() => {
    if (active.value === source) active.value = undefined
  })
}

export function useBreadcrumbs() {
  const route = useRoute()
  const { t } = useI18n()
  const workspaceStore = useWorkspaceStore()
  const projectStore = useProjectStore()
  const userStore = useUserStore()
  const activeSprint = useSprintBreadcrumbState()
  const aidocDocumentTitle = useAidocDocumentTitle()
  const { page: activeIssue, preview: activePreview } = useIssueBreadcrumbState()

  const items = computed<BreadcrumbItem[]>(() => {
    const workspace = getStringParam(route.params.workspace)
    if (!workspace) return []

    const previewSource = route.name === 'project' || route.name === 'sprint' ? activePreview.value?.() : undefined
    const preview = previewSource?.workspace === workspace ? previewSource : undefined
    const info = workspaceStore.workspaceInfo
    const currentWorkspace = info?.slug === workspace ? info : undefined
    const logo = currentWorkspace?.logo
    const image = logo && logo !== '00000000-0000-0000-0000-000000000000'
      ? getUrlFile(logo)
      : undefined
    const params = { workspace }
    const trail: BreadcrumbItem[] = [{
      title: currentWorkspace?.name || workspace,
      to: { name: 'general-workspace', params },
      icon: 'home',
      image,
    }]

    if (isAidocRoute(route.name)) {
      trail.push({ title: t('aidoc.title'), to: { name: 'aidoc', params }, icon: 'aidoc' })
      if (route.name === 'doc') {
        trail.push({ title: aidocDocumentTitle.value || t('aidoc.document.label') })
      }
    } else if (route.name === 'workspace-settings') {
      trail.push({ title: t('selectWorkspace.settings'), to: { name: 'workspace-settings', params }, icon: 'settings' })
    } else if (route.name === 'project' || route.name === 'project-settings' || route.name === 'issue') {
      const { project, loadedProjectRoute } = projectStore
      const projectKey = getStringParam(route.params.project)
      if (project?.name && loadedProjectRoute?.workspaceSlug === workspace &&
          loadedProjectRoute.projectKey === projectKey) {
        const emoji = formatProjectEmoji(project.emoji)
        const close = preview?.close
        trail.push({
          title: project.name,
          to: getProjectRoute(workspace, project) ?? undefined,
          image: emoji && project.logo ? getUrlFile(project.logo) : undefined,
          imageSize: 20,
          emoji,
          onClickCapture: close ? (event) => {
            if (event.defaultPrevented || event.button !== 0 ||
              event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            close()
          } : undefined,
        })
      }
      if (route.name === 'project-settings') {
        trail.push({ title: t('selectWorkspace.settings'), to: { name: 'project-settings', params: route.params }, icon: 'settings' })
      }
      if (route.name === 'issue') {
        const source = activeIssue.value?.()
        const issue = source?.workspace === workspace && source.project === projectKey &&
          source.issueKey === getStringParam(route.params.issue) ? source.issue : undefined
        appendIssueBreadcrumbs(trail, workspace, issue, project?.identifier)
      }
    } else if (route.name === 'sprint') {
      const sprint = getStringParam(route.params.sprint)
      const source = activeSprint.value
      const title = source?.workspace === workspace && source.sprint === sprint
        ? source.getTitle()
        : undefined
      if (title) trail.push({ title, to: { name: 'sprint', params: { workspace, sprint } } })
    } else if (route.name === 'profile') {
      const user = userStore.user
      trail.push({
        title: t('common.menu.profile'),
        icon: 'profile',
        image: user?.avatar_id ? getUrlFile(user.avatar_id) : user?.avatar,
      })
    }

    if (preview) {
      appendIssueBreadcrumbs(trail, workspace, preview.issue, preview.projectIdentifier, preview.issueNumber)
    }
    return trail
  })

  function setAidocDocumentTitle(title?: string) {
    aidocDocumentTitle.value = title
  }

  return { items, setAidocDocumentTitle }
}

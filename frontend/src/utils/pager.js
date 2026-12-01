// 쪽 넘김 (UI-28) 번호 줄 계산: 화면(Pager.jsx)은 이 값으로 번호를 그림
// 번호 줄은 그대로 두고, 줄의 끝 번호로 가면 그 쪽이 첫 자리, 첫 번호로 가면 마지막 자리로 줄이 움직임

export const PAGER_MAX_NUMBERS = 10 // 한 줄에 보이는 번호 수

// 처음 줄의 첫 번호: 지금 쪽이 든 10개 묶음 (3쪽 → 1, 12쪽 → 11)
export const blockStart = (page) => Math.floor((page - 1) / PAGER_MAX_NUMBERS) * PAGER_MAX_NUMBERS + 1

// 쪽이 줄 밖이면 보이게 맞춘 줄의 첫 번호 (앞쪽이면 그 쪽이 마지막 자리, 뒤쪽이면 첫 자리)
function fitStart(start, page) {
  if (page < start) return Math.max(1, page - PAGER_MAX_NUMBERS + 1)
  if (page > start + PAGER_MAX_NUMBERS - 1) return page
  return start
}

// 보일 줄 { start, end }: 기억한 첫 번호(savedStart), 전체 쪽 수(total), 지금 쪽(current)
// 전체 쪽 수가 줄어 기억한 첫 번호를 넘으면 마지막 10개 묶음부터 (번호가 하나만 남지 않게)
export function pagerRange(savedStart, total, current) {
  const baseStart = savedStart > total ? Math.max(1, total - PAGER_MAX_NUMBERS + 1) : savedStart
  const start = fitStart(baseStart, current)
  return { start, end: Math.min(start + PAGER_MAX_NUMBERS - 1, total) }
}

// 번호, [<] [>]로 target 쪽에 갈 때 기억할 첫 번호: 줄 끝이면 그 쪽이 첫 자리, 줄 처음이면 마지막 자리, 가운데면 그대로
export function nextStart(target, { start, end }, total) {
  if (target >= end && end < total) return target
  if (target <= start && start > 1) return Math.max(1, target - PAGER_MAX_NUMBERS + 1)
  return start
}

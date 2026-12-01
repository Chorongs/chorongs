import { toCanvas, toPng } from 'html-to-image'
import { useState } from 'react'
import useUiStore from '../../store/useUiStore'
import { Button } from '../../styles/common'
import { getPageRanges } from '../../utils/format'

// CM-18 결과 저장: targetRef가 가리키는 영역을 PNG 또는 PDF로 내려받음. 브라우저에서만 만들고 서버로 보내지 않음
// 회원, 비회원 모두 사용 (로그인 확인 없음)
// targetRef: 담을 요소 / fileName: 파일 이름 앞부분 (뒤에 '_20261201'과 확장자를 붙임)
// format: 'png'(기본, [이미지로 저장]) 또는 'pdf'([PDF로 저장]). pdf는 targetRef의 바로 아래 요소를 한 구역으로 보고 쪽을 나눔
const FORMAT_TEXT = {
  png: { label: '이미지로 저장', saving: '이미지 만드는 중이에요', done: '이미지로 저장했어요', fail: '이미지를 만들지 못했어요' },
  pdf: { label: 'PDF로 저장', saving: 'PDF 만드는 중이에요', done: 'PDF로 저장했어요', fail: 'PDF를 만들지 못했어요' },
}
// A4 세로 (mm)
const PAGE = { width: 210, height: 297, margin: 10 }
const getDateText = (date) =>
  [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((part) => String(part).padStart(2, '0')).join('')

// 라이브러리가 SVG 안쪽 모양(색, 선, 글자)의 CSS를 옮기지 못해 검게 나오므로, 만드는 동안만 직접 적고 되돌림
const SVG_STYLES = [
  'fill',
  'stroke',
  'stroke-width',
  'opacity',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
  'dominant-baseline',
]
const writeSvgStyles = (root) => {
  const restores = [...root.querySelectorAll('svg *')].map((element) => {
    const before = element.getAttribute('style')
    const computed = getComputedStyle(element)
    SVG_STYLES.forEach((name) => element.style.setProperty(name, computed.getPropertyValue(name)))
    return () => (before === null ? element.removeAttribute('style') : element.setAttribute('style', before))
  })
  return () => restores.forEach((restore) => restore())
}

const savePng = async (node, options, fileName) => {
  const link = document.createElement('a')
  link.href = await toPng(node, options)
  link.download = `${fileName}.png`
  link.click()
}

// 한 번에 그린 그림을 구역 경계에서 잘라 A4 쪽마다 올림
const savePdf = async (node, options, fileName) => {
  // PDF 라이브러리는 누를 때만 불러옴
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), toCanvas(node, options)])
  const box = node.getBoundingClientRect()
  const blocks = [...node.children].map((child) => {
    const rect = child.getBoundingClientRect()
    return { top: rect.top - box.top, bottom: rect.bottom - box.top }
  })
  const contentWidth = PAGE.width - 2 * PAGE.margin
  const contentHeight = PAGE.height - 2 * PAGE.margin
  const mmPerPx = contentWidth / box.width
  const canvasPerPx = canvas.width / box.width
  // 화면 바탕색 'rgb(r, g, b)'를 쪽 전체에 칠함 (다크 모드에서 흰 여백이 생기지 않게)
  const color = options.backgroundColor.match(/\d+/g).slice(0, 3).map(Number)
  const doc = new jsPDF()

  getPageRanges(blocks, contentHeight / mmPerPx).forEach(({ top, bottom }, index) => {
    if (index > 0) doc.addPage()
    const part = document.createElement('canvas')
    part.width = canvas.width
    part.height = Math.round((bottom - top) * canvasPerPx)
    part
      .getContext('2d')
      .drawImage(canvas, 0, Math.round(top * canvasPerPx), part.width, part.height, 0, 0, part.width, part.height)
    // 쪽보다 큰 구역은 줄여서 한 쪽에 넣음
    const height = (bottom - top) * mmPerPx
    const fit = Math.min(1, contentHeight / height)
    doc.setFillColor(...color)
    doc.rect(0, 0, PAGE.width, PAGE.height, 'F')
    const left = PAGE.margin + (contentWidth * (1 - fit)) / 2
    doc.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', left, PAGE.margin, contentWidth * fit, height * fit)
  })
  doc.save(`${fileName}.pdf`)
}

function SaveImageButton({ targetRef, fileName, format = 'png' }) {
  const text = FORMAT_TEXT[format]
  const showToast = useUiStore((state) => state.showToast)
  // 만드는 중에는 다시 누를 수 없음 (E5)
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    setIsSaving(true)
    let restoreSvg
    try {
      restoreSvg = writeSvgStyles(targetRef.current)
      const options = {
        // 선명하게 2배 크기, 바탕은 지금 화면의 색 (다크 모드 포함)
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        // 요소의 바깥 여백은 그림을 밀기 때문에 없앰
        style: { margin: '0' },
      }
      const save = format === 'pdf' ? savePdf : savePng
      await save(targetRef.current, options, `${fileName}_${getDateText(new Date())}`)
      showToast(text.done)
    } catch {
      showToast(text.fail)
    } finally {
      restoreSvg?.()
      setIsSaving(false)
    }
  }

  return (
    <Button $variant="outline" disabled={isSaving} onClick={handleSave}>
      {isSaving ? text.saving : text.label}
    </Button>
  )
}

export default SaveImageButton

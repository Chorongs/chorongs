import { toCanvas, toPng } from 'html-to-image'
import { useState } from 'react'
import styled from 'styled-components'
import useUiStore from '../../store/useUiStore'
import { Button } from '../../styles/common'
import { getPageRanges, pickFontFaces } from '../../utils/format'
import Modal from '../ui/Modal'

// CM-18 결과 저장: targetRef가 가리키는 영역을 PNG 또는 PDF로 내려받음. 브라우저에서만 만들고 서버로 보내지 않음
// 회원, 비회원 모두 사용 (로그인 확인 없음)
// targetRef: 담을 요소 / fileName: 파일 이름 앞부분 (뒤에 '_20261201'과 확장자를 붙임)
// format: 'png'(기본, [이미지로 저장]) 또는 'pdf'([미리보기] [PDF로 저장]). pdf는 targetRef의 바로 아래 요소를 한 구역으로 보고 쪽을 나눔
// 미리보기 창에 보이는 쪽 그림과 저장하는 PDF의 쪽은 같은 것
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

// 글꼴: 그림에 담으려면 글꼴 파일을 CSS 안에 넣어야 하는데, 라이브러리에 맡기면 모든 굵기를 누를 때마다 다시 담아 느림.
// 그래서 담는 영역에서 실제 쓰는 굵기만 넣고, 받아 온 파일은 이 탭에 기억해 다시 씀
const savedFiles = new Map()
const remember = (url, load) => {
  if (!savedFiles.has(url)) {
    // 실패하면 다음에 다시 받도록 지움
    savedFiles.set(url, load(url).catch((error) => {
      savedFiles.delete(url)
      throw error
    }))
  }
  return savedFiles.get(url)
}
const loadText = async (url) => (await fetch(url)).text()
const loadDataUrl = async (url) => {
  const blob = await (await fetch(url)).blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
}

// 못 만들면 undefined (라이브러리의 기본 방법을 씀)
const getFontCss = async (node) => {
  try {
    const weights = new Set([node, ...node.querySelectorAll('*')].map((element) => getComputedStyle(element).fontWeight))
    const sheets = [...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => link.href)
    const faces = await Promise.all(
      sheets.map(async (sheet) =>
        pickFontFaces(await remember(sheet, loadText), weights).map(async (face) => {
          const path = face.match(/url\(["']?([^"')]+\.woff2)["']?\)/)?.[1]
          if (!path) return ''
          const data = await remember(new URL(path, sheet).href, loadDataUrl)
          return face.replace(/src:[^;}]+/, () => `src:url(${data}) format("woff2")`)
        }),
      ),
    )
    const css = (await Promise.all(faces.flat())).join('')
    return css || undefined
  } catch {
    return undefined
  }
}

const savePng = async (node, options, fileName) => {
  const link = document.createElement('a')
  link.href = await toPng(node, options)
  link.download = `${fileName}.png`
  link.click()
}

// 한 번에 그린 그림을 구역 경계에서 잘라 A4 쪽 그림을 만들고, 그 그림들로 PDF를 만듦: { doc, pages }
const makePdf = async (node, options) => {
  // PDF 라이브러리는 누를 때만 불러옴
  const [{ jsPDF }, canvas] = await Promise.all([import('jspdf'), toCanvas(node, options)])
  const box = node.getBoundingClientRect()
  const blocks = [...node.children].map((child) => {
    const rect = child.getBoundingClientRect()
    return { top: rect.top - box.top, bottom: rect.bottom - box.top }
  })
  const contentWidth = PAGE.width - 2 * PAGE.margin
  const contentHeight = PAGE.height - 2 * PAGE.margin
  const canvasPerPx = canvas.width / box.width
  const canvasPerMm = canvas.width / contentWidth
  const doc = new jsPDF()

  const pages = getPageRanges(blocks, (contentHeight / contentWidth) * box.width).map(({ top, bottom }, index) => {
    const page = document.createElement('canvas')
    page.width = Math.round(PAGE.width * canvasPerMm)
    page.height = Math.round(PAGE.height * canvasPerMm)
    const context = page.getContext('2d')
    // 쪽 전체를 화면 바탕색으로 (다크 모드에서 흰 여백이 생기지 않게)
    context.fillStyle = options.backgroundColor
    context.fillRect(0, 0, page.width, page.height)
    // 쪽보다 큰 구역은 줄여서 한 쪽에 넣음
    const height = Math.round((bottom - top) * canvasPerPx)
    const fit = Math.min(1, (contentHeight * canvasPerMm) / height)
    const left = PAGE.margin * canvasPerMm + (canvas.width * (1 - fit)) / 2
    context.drawImage(
      canvas,
      0,
      Math.round(top * canvasPerPx),
      canvas.width,
      height,
      left,
      PAGE.margin * canvasPerMm,
      canvas.width * fit,
      height * fit,
    )
    const image = page.toDataURL('image/jpeg', 0.92)
    if (index > 0) doc.addPage()
    doc.addImage(image, 'JPEG', 0, 0, PAGE.width, PAGE.height)
    return image
  })
  return { doc, pages }
}

const Row = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
`

// 미리보기 창 위: 제목과 저장 버튼 (쪽을 내리지 않고 바로 누를 수 있게)
const PreviewHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  & > h3 {
    font-size: var(--fs-h4);
    font-weight: 800;
  }
`

const Pages = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  & > img {
    width: 100%;
    border: 1px solid var(--line);
    box-shadow: var(--shadow-1);
  }
`

function SaveImageButton({ targetRef, fileName, format = 'png' }) {
  const text = FORMAT_TEXT[format]
  const showToast = useUiStore((state) => state.showToast)
  // 만드는 중인 일: 'save' 또는 'preview' (없으면 null). 만드는 중에는 다시 누를 수 없음 (E5)
  const [busy, setBusy] = useState(null)
  // 미리보기 창에 보일 PDF: { doc, pages, name } (닫혀 있으면 null)
  const [preview, setPreview] = useState(null)

  // targetRef 영역을 담을 준비를 하고 make(요소, 옵션, 파일 이름)를 실행
  const run = async (kind, failText, make) => {
    setBusy(kind)
    let restoreSvg
    try {
      restoreSvg = writeSvgStyles(targetRef.current)
      const options = {
        // 선명하게 2배 크기, 바탕은 지금 화면의 색 (다크 모드 포함)
        pixelRatio: 2,
        backgroundColor: getComputedStyle(document.body).backgroundColor,
        // 요소의 바깥 여백은 그림을 밀기 때문에 없앰
        style: { margin: '0' },
        fontEmbedCSS: await getFontCss(targetRef.current),
      }
      await make(targetRef.current, options, `${fileName}_${getDateText(new Date())}`)
    } catch {
      showToast(failText)
    } finally {
      restoreSvg?.()
      setBusy(null)
    }
  }

  const saveDoc = (doc, name) => {
    doc.save(`${name}.pdf`)
    showToast(text.done)
  }

  const handleSave = () =>
    run('save', text.fail, async (node, options, name) => {
      if (format === 'pdf') {
        const { doc } = await makePdf(node, options)
        saveDoc(doc, name)
        return
      }
      await savePng(node, options, name)
      showToast(text.done)
    })

  const handlePreview = () =>
    run('preview', '미리보기를 만들지 못했어요', async (node, options, name) => {
      setPreview({ ...(await makePdf(node, options)), name })
    })

  return (
    <Row>
      {format === 'pdf' && (
        <Button $variant="outline" disabled={busy !== null} onClick={handlePreview}>
          {busy === 'preview' ? '미리보기 만드는 중이에요' : '미리보기'}
        </Button>
      )}
      <Button $variant="outline" disabled={busy !== null} onClick={handleSave}>
        {busy === 'save' ? text.saving : text.label}
      </Button>
      <Modal isOpen={preview !== null} onClose={() => setPreview(null)} label="PDF 미리보기" width={720}>
        <PreviewHead>
          <h3>PDF 미리보기</h3>
          <Button $size="sm" onClick={() => saveDoc(preview.doc, preview.name)}>
            PDF로 저장
          </Button>
        </PreviewHead>
        <Pages>
          {preview?.pages.map((image, index) => (
            <img key={index} src={image} alt={`PDF ${index + 1}쪽`} />
          ))}
        </Pages>
      </Modal>
    </Row>
  )
}

export default SaveImageButton

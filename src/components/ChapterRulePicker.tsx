import type { ChapterRule } from '../types'
import { customPatternError, RULE_LABELS, type SplitResult } from '../lib/txt'

interface RuleValue {
  rule: ChapterRule
  pattern: string
}

interface Props {
  value: RuleValue
  onChange: (next: RuleValue) => void
  result: SplitResult | null
  previewLimit?: number
}

const RULES: ChapterRule[] = ['auto', 'chapter', 'number', 'custom']
const SHORT_LABELS: Record<ChapterRule, string> = {
  auto: '自动识别',
  chapter: '第X章',
  number: '1、序号',
  custom: '自定义',
}

export function ChapterRulePicker({ value, onChange, result, previewLimit = 6 }: Props) {
  const error = value.rule === 'custom' ? customPatternError(value.pattern) : null
  const detected =
    result && result.rule !== 'auto' ? `（当前按「${RULE_LABELS[result.rule]}」解析）` : ''
  const preview = result?.chapters.slice(0, previewLimit) ?? []
  const rest = Math.max(0, (result?.chapters.length ?? 0) - preview.length)
  return (
    <div className="parse-picker">
      <div className="segmented parse-rules">
        {RULES.map((rule) => (
          <button
            key={rule}
            className={value.rule === rule ? 'is-on' : ''}
            onClick={() => onChange({ ...value, rule })}
          >
            {SHORT_LABELS[rule]}
          </button>
        ))}
      </div>

      {value.rule === 'custom' && (
        <input
          className="pattern-input"
          value={value.pattern}
          onChange={(event) => onChange({ ...value, pattern: event.target.value })}
          placeholder="例如：^\\s*第[0-9一二三四五六七八九十]+章.*$"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
        />
      )}

      {error ? (
        <p className="parse-status is-warn">{error}</p>
      ) : result && result.matched >= 2 ? (
        <p className="parse-status">
          识别到 <b>{result.matched}</b> 个标题，共 <b>{result.chapters.length}</b> 章
          {detected}
        </p>
      ) : (
        <p className="parse-status is-warn">
          没有识别到章节标题，将整篇作为一章{detected}
        </p>
      )}

      {preview.length > 0 && result && result.matched >= 2 && (
        <div className="parse-preview">
          {preview.map((chapter, index) => {
            const isPreface = chapter.title === '前言'
            const number = preview[0]?.title === '前言' ? index : index + 1
            return (
              <div className="parse-row" key={index}>
                <b>
                  {isPreface ? '前言' : `${String(number).padStart(2, '0')} · ${chapter.title}`}
                </b>
                <span>{chapter.paras.join(' ').slice(0, 70) || '（无内容）'}</span>
              </div>
            )
          })}
          {rest > 0 && <p className="parse-more">还有 {rest} 章…</p>}
        </div>
      )}

      {value.rule === 'custom' && !error && (
        <p className="parse-hint">
          正则按行匹配，第一个捕获组会作为章节标题；没有捕获组时整行作为标题。
        </p>
      )}
    </div>
  )
}

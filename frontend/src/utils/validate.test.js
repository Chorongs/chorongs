import { describe, expect, it } from 'vitest'
import {
  getAboutMeError,
  getBirthInputState,
  getCreditError,
  getMoneyError,
  getMonthsOptions,
  isBlank,
  isLengthInRange,
  isNumberInRange,
  isAdultBirthDate,
  isSafeReturnPath,
  isValidAdminName,
  isValidBirthDate,
  isValidIncome,
  isValidMonths,
  isValidNeed,
  isValidNickname,
} from './validate'

describe('isBlank', () => {
  it('공백만 있는 글자는 빈 값이다', () => {
    // Given
    const value = '   '
    // When
    const result = isBlank(value)
    // Then
    expect(result).toBe(true)
  })

  it('null은 빈 값이다', () => {
    // Given
    const value = null
    // When
    const result = isBlank(value)
    // Then
    expect(result).toBe(true)
  })

  it('숫자 0은 빈 값이 아니다', () => {
    // Given
    const value = 0
    // When
    const result = isBlank(value)
    // Then
    expect(result).toBe(false)
  })
})

describe('isNumberInRange', () => {
  it('범위 끝 값(max)은 통과한다', () => {
    // Given
    const value = 100
    // When
    const result = isNumberInRange(value, 1, 100)
    // Then
    expect(result).toBe(true)
  })

  it('범위보다 크면 실패한다', () => {
    // Given
    const value = 101
    // When
    const result = isNumberInRange(value, 1, 100)
    // Then
    expect(result).toBe(false)
  })

  it('빈 글자는 0으로 보지 않고 실패한다', () => {
    // Given
    const value = ''
    // When
    const result = isNumberInRange(value, 0, 100)
    // Then
    expect(result).toBe(false)
  })

  it('숫자가 아닌 글자는 실패한다', () => {
    // Given
    const value = 'abc'
    // When
    const result = isNumberInRange(value, 0, 100)
    // Then
    expect(result).toBe(false)
  })
})

describe('isLengthInRange', () => {
  it('앞뒤 공백을 빼고 글자 수를 센다', () => {
    // Given
    const text = '  가나다  '
    // When
    const result = isLengthInRange(text, 1, 3)
    // Then
    expect(result).toBe(true)
  })

  it('최대 글자 수를 넘으면 실패한다', () => {
    // Given
    const text = '가나다라'
    // When
    const result = isLengthInRange(text, 1, 3)
    // Then
    expect(result).toBe(false)
  })
})

describe('isValidNickname', () => {
  it('2자 닉네임은 통과한다', () => {
    // Given
    const nickname = '캐링'
    // When
    const result = isValidNickname(nickname)
    // Then
    expect(result).toBe(true)
  })

  it('1자 닉네임은 실패한다', () => {
    // Given
    const nickname = '캐'
    // When
    const result = isValidNickname(nickname)
    // Then
    expect(result).toBe(false)
  })

  it('12자 닉네임은 통과한다', () => {
    // Given
    const nickname = '가나다라마바사아자차카타'
    // When
    const result = isValidNickname(nickname)
    // Then
    expect(result).toBe(true)
  })

  it('13자 닉네임은 실패한다', () => {
    // Given
    const nickname = '가나다라마바사아자차카타파'
    // When
    const result = isValidNickname(nickname)
    // Then
    expect(result).toBe(false)
  })

  it('공백으로만 2자를 채우면 실패한다', () => {
    // Given
    const nickname = ' 캐 '
    // When
    const result = isValidNickname(nickname)
    // Then
    expect(result).toBe(false)
  })
})

describe('isValidBirthDate', () => {
  const today = new Date(2026, 10, 17)

  it('형식에 맞는 지난 날짜는 통과한다', () => {
    // Given
    const text = '1999-03-15'
    // When
    const result = isValidBirthDate(text, today)
    // Then
    expect(result).toBe(true)
  })

  it('오늘 날짜는 통과한다', () => {
    // Given
    const text = '2026-11-17'
    // When
    const result = isValidBirthDate(text, today)
    // Then
    expect(result).toBe(true)
  })

  it('미래 날짜는 실패한다', () => {
    // Given
    const text = '2026-11-18'
    // When
    const result = isValidBirthDate(text, today)
    // Then
    expect(result).toBe(false)
  })

  it('1900년 이전은 실패한다', () => {
    // Given
    const text = '1899-12-31'
    // When
    const result = isValidBirthDate(text, today)
    // Then
    expect(result).toBe(false)
  })

  it('없는 날짜(2월 30일)는 실패한다', () => {
    // Given
    const text = '2001-02-30'
    // When
    const result = isValidBirthDate(text, today)
    // Then
    expect(result).toBe(false)
  })

  it('형식이 다르면(YYYY.MM.DD) 실패한다', () => {
    // Given
    const text = '1999.03.15'
    // When
    const result = isValidBirthDate(text, today)
    // Then
    expect(result).toBe(false)
  })
})

describe('isSafeReturnPath', () => {
  it("'/'로 시작하는 사이트 안 주소는 통과한다", () => {
    // Given
    const path = '/search?purpose=생활비'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(true)
  })

  it("'//'로 시작하는 다른 사이트 주소는 실패한다", () => {
    // Given
    const path = '//evil.example.com'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('http로 시작하는 바깥 주소는 실패한다', () => {
    // Given
    const path = 'https://evil.example.com'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it("'/\\'로 시작하는 주소는 실패한다", () => {
    // Given
    const path = '/\\evil.example.com'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('값이 없으면 실패한다', () => {
    // Given
    const path = null
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('/ 뒤에 탭이 끼어 있으면 실패한다', () => {
    // Given
    const path = '/\t/evil.example.com'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('/ 뒤에 줄바꿈이 끼어 있으면 실패한다', () => {
    // Given
    const path = '/\n/evil.example.com'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('javascript:로 시작하는 주소는 실패한다', () => {
    // Given
    const path = 'javascript:alert(1)'
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('빈 글자는 실패한다', () => {
    // Given
    const path = ''
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('숫자는 실패한다', () => {
    // Given
    const path = 1
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('객체는 실패한다', () => {
    // Given
    const path = { pathname: '/search' }
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })

  it('undefined는 실패한다', () => {
    // Given
    const path = undefined
    // When
    const result = isSafeReturnPath(path)
    // Then
    expect(result).toBe(false)
  })
})

describe('isValidIncome', () => {
  it('연소득 0만원은 통과한다', () => {
    // Given
    const income = 0
    // When
    const result = isValidIncome(income)
    // Then
    expect(result).toBe(true)
  })

  it('연소득 99,999만원은 통과한다', () => {
    // Given
    const income = 99999
    // When
    const result = isValidIncome(income)
    // Then
    expect(result).toBe(true)
  })

  it('연소득 100,000만원은 실패한다', () => {
    // Given
    const income = 100000
    // When
    const result = isValidIncome(income)
    // Then
    expect(result).toBe(false)
  })

  it('연소득이 비어 있으면 실패한다', () => {
    // Given
    const income = null
    // When
    const result = isValidIncome(income)
    // Then
    expect(result).toBe(false)
  })
})

describe('isValidNeed', () => {
  it('필요 금액 1만원은 통과한다', () => {
    // Given
    const need = 1
    // When
    const result = isValidNeed(need)
    // Then
    expect(result).toBe(true)
  })

  it('필요 금액 0원은 실패한다', () => {
    // Given
    const need = 0
    // When
    const result = isValidNeed(need)
    // Then
    expect(result).toBe(false)
  })

  it('필요 금액 10억원(100,000만원)은 통과한다', () => {
    // Given
    const need = 100000
    // When
    const result = isValidNeed(need)
    // Then
    expect(result).toBe(true)
  })

  it('필요 금액이 10억원을 넘으면 실패한다', () => {
    // Given
    const need = 100001
    // When
    const result = isValidNeed(need)
    // Then
    expect(result).toBe(false)
  })
})

describe('getMonthsOptions', () => {
  it('전월세는 60, 120, 180개월이다', () => {
    // Given
    const purpose = '전월세'
    // When
    const result = getMonthsOptions(purpose)
    // Then
    expect(result).toEqual([60, 120, 180])
  })

  it('주택 구입은 60, 120, 180개월이다', () => {
    // Given
    const purpose = '주택 구입'
    // When
    const result = getMonthsOptions(purpose)
    // Then
    expect(result).toEqual([60, 120, 180])
  })

  it('생활비는 12, 36, 60개월이다', () => {
    // Given
    const purpose = '생활비'
    // When
    const result = getMonthsOptions(purpose)
    // Then
    expect(result).toEqual([12, 36, 60])
  })
})

describe('isValidMonths', () => {
  it('잘 모르겠어요(0)는 어느 용도에서나 통과한다', () => {
    // Given
    const purpose = '전월세'
    // When
    const result = isValidMonths(purpose, 0)
    // Then
    expect(result).toBe(true)
  })

  it('전월세에서 120개월은 통과한다', () => {
    // Given
    const purpose = '전월세'
    // When
    const result = isValidMonths(purpose, 120)
    // Then
    expect(result).toBe(true)
  })

  it('생활비에서 120개월은 선택지에 없어 실패한다', () => {
    // Given
    const purpose = '생활비'
    // When
    const result = isValidMonths(purpose, 120)
    // Then
    expect(result).toBe(false)
  })

  it('기간을 고르지 않으면(null) 실패한다', () => {
    // Given
    const purpose = '생활비'
    // When
    const result = isValidMonths(purpose, null)
    // Then
    expect(result).toBe(false)
  })
})

const validAboutMe = { job: 'OFFICE', ageGroup: 'YOUTH', income: 3000, debtMonthly: 0, debtUnknown: false }
const validMoney = { purpose: '생활비', need: 500, months: 36 }
const validCredit = { creditBand: 'BAND3', overdue: false, priorities: ['LOW_RATE'] }

describe('getAboutMeError', () => {
  it('모두 채우면 null이다', () => {
    // Given
    const input = { ...validAboutMe }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result).toBeNull()
  })

  it('직업을 안 골랐으면 job 칸이 걸린다', () => {
    // Given
    const input = { ...validAboutMe, job: null }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result.field).toBe('job')
  })

  it('나이를 안 골랐으면 ageGroup 칸이 걸린다', () => {
    // Given
    const input = { ...validAboutMe, ageGroup: null }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result.field).toBe('ageGroup')
  })

  it('연소득이 99,999를 넘으면 income 칸이 걸린다', () => {
    // Given
    const input = { ...validAboutMe, income: 100000 }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result.field).toBe('income')
  })

  it('기존 대출을 비워 두면 debt 칸이 걸린다', () => {
    // Given
    const input = { ...validAboutMe, debtMonthly: null }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result.field).toBe('debt')
  })

  it('기존 대출을 잘 모르겠어요(debtUnknown)로 고르면 통과한다', () => {
    // Given
    const input = { ...validAboutMe, debtMonthly: null, debtUnknown: true }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result).toBeNull()
  })

  it('칸이 여러 개 틀리면 먼저 나오는 칸(job)이 걸린다', () => {
    // Given
    const input = { ...validAboutMe, job: null, income: -1 }
    // When
    const result = getAboutMeError(input)
    // Then
    expect(result.field).toBe('job')
  })
})

describe('getMoneyError', () => {
  it('모두 채우면 null이다', () => {
    // Given
    const input = { ...validMoney }
    // When
    const result = getMoneyError(input)
    // Then
    expect(result).toBeNull()
  })

  it('용도를 안 골랐으면 purpose 칸이 걸린다', () => {
    // Given
    const input = { ...validMoney, purpose: null }
    // When
    const result = getMoneyError(input)
    // Then
    expect(result.field).toBe('purpose')
  })

  it('필요 금액이 1만원 미만이면 need 칸이 걸린다', () => {
    // Given
    const input = { ...validMoney, need: 0 }
    // When
    const result = getMoneyError(input)
    // Then
    expect(result.field).toBe('need')
  })

  it('기간을 안 골랐으면 months 칸이 걸린다', () => {
    // Given
    const input = { ...validMoney, months: null }
    // When
    const result = getMoneyError(input)
    // Then
    expect(result.field).toBe('months')
  })

  it('기간을 잘 모르겠어요(0)로 고르면 통과한다', () => {
    // Given
    const input = { ...validMoney, months: 0 }
    // When
    const result = getMoneyError(input)
    // Then
    expect(result).toBeNull()
  })
})

describe('getCreditError', () => {
  it('모두 채우면 null이다', () => {
    // Given
    const input = { ...validCredit }
    // When
    const result = getCreditError(input)
    // Then
    expect(result).toBeNull()
  })

  it('신용 구간을 안 골랐으면 creditBand 칸이 걸린다', () => {
    // Given
    const input = { ...validCredit, creditBand: null }
    // When
    const result = getCreditError(input)
    // Then
    expect(result.field).toBe('creditBand')
  })

  it('연체 여부를 안 골랐으면 overdue 칸이 걸린다', () => {
    // Given
    const input = { ...validCredit, overdue: null }
    // When
    const result = getCreditError(input)
    // Then
    expect(result.field).toBe('overdue')
  })

  it('가장 중요한 것을 하나도 안 골랐으면 priorities 칸이 걸린다', () => {
    // Given
    const input = { ...validCredit, priorities: [] }
    // When
    const result = getCreditError(input)
    // Then
    expect(result.field).toBe('priorities')
  })

  it('가장 중요한 것을 4개 고르면 priorities 칸이 걸린다', () => {
    // Given
    const input = { ...validCredit, priorities: ['A', 'B', 'C', 'D'] }
    // When
    const result = getCreditError(input)
    // Then
    expect(result.field).toBe('priorities')
  })
})

describe('isValidAdminName', () => {
  it('앞뒤 공백을 뺀 2~20자는 통과한다', () => {
    // Given
    const name = ' 통비 '
    // When
    const result = isValidAdminName(name)
    // Then
    expect(result).toBe(true)
  })

  it('21자는 통과하지 않는다', () => {
    // Given
    const name = '가'.repeat(21)
    // When
    const result = isValidAdminName(name)
    // Then
    expect(result).toBe(false)
  })
})

describe('getBirthInputState', () => {
  const today = new Date(2026, 10, 17)

  it('아무것도 안 쳤으면 empty', () => {
    // Given
    const text = ''
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('empty')
  })

  it('치는 중이고 틀린 곳이 없으면 typing', () => {
    // Given
    const text = '199001'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('typing')
  })

  it('맞는 날짜 8자리는 ok', () => {
    // Given
    const text = '19900101'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('ok')
  })

  it('붙임표가 있어도 숫자만 보고 ok', () => {
    // Given
    const text = '1990-01-01'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('ok')
  })

  it('첫 자리가 3이면 연도가 될 수 없어 bad', () => {
    // Given
    const text = '3'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('1900년 전 연도는 bad', () => {
    // Given
    const text = '1899'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('올해 뒤 연도는 bad', () => {
    // Given
    const text = '2027'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('월 첫 자리가 2 이상이면 bad', () => {
    // Given
    const text = '19902'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('13월은 bad', () => {
    // Given
    const text = '199013'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('만 19세가 되는 해(2007년)의 이번 달까지는 typing', () => {
    // Given
    const text = '200711'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('typing')
  })

  it('만 19세가 되는 해(2007년)의 아직 안 온 달은 bad', () => {
    // Given
    const text = '200712'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('일 첫 자리가 4 이상이면 bad', () => {
    // Given
    const text = '1990014'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('만 19세가 되는 해의 이번 달에 오늘까지의 날이 남아 있으면 typing', () => {
    // Given
    const text = '2007111'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('typing')
  })

  it('만 19세가 되는 해의 이번 달에 남은 날이 모두 오늘 뒤면 7자리에서 bad', () => {
    // Given
    const text = '2007112'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('그달에 없는 날(2월 30일, 31일)뿐이면 7자리에서 bad', () => {
    // Given
    const text = '1990023'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('그달에 있는 날(1월 30일, 31일)이면 7자리에서 typing', () => {
    // Given
    const text = '1990013'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('typing')
  })

  it('없는 날짜(2월 30일)는 bad', () => {
    // Given
    const text = '20010230'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('오늘보다 미래 날짜는 bad', () => {
    // Given
    const text = '20261118'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('만 19세가 안 되는 해(2008년)는 연도만 쳐도 bad', () => {
    // Given
    const text = '2008'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })

  it('만 19세가 되는 해(2007년)는 연도만으로는 typing', () => {
    // Given
    const text = '2007'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('typing')
  })

  it('8자리를 다 쳤는데 만 19세 생일 전이면 bad', () => {
    // Given
    const text = '20071118'
    // When
    const result = getBirthInputState(text, today)
    // Then
    expect(result).toBe('bad')
  })
})

describe('isAdultBirthDate', () => {
  const today = new Date(2026, 10, 17)

  it('만 19세 생일 당일은 통과한다', () => {
    // Given
    const text = '2007-11-17'
    // When
    const result = isAdultBirthDate(text, today)
    // Then
    expect(result).toBe(true)
  })

  it('만 19세 생일 하루 전은 실패한다', () => {
    // Given
    const text = '2007-11-18'
    // When
    const result = isAdultBirthDate(text, today)
    // Then
    expect(result).toBe(false)
  })

  it('맞지 않는 날짜(2월 30일)는 실패한다', () => {
    // Given
    const text = '2001-02-30'
    // When
    const result = isAdultBirthDate(text, today)
    // Then
    expect(result).toBe(false)
  })

  it('2월 29일생은 평년 2월 28일에 생일이 지난 것으로 본다', () => {
    // Given
    const text = '2008-02-29'
    const nonLeapDay = new Date(2027, 1, 28)
    // When
    const result = isAdultBirthDate(text, nonLeapDay)
    // Then
    expect(result).toBe(true)
  })
})

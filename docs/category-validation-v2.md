# 카테고리 검증 2차: 신규 상품을 받는 규격과 격리 판정

## 실제 운영 자료 재점검 (읽기 전용)

고유 상품 42개가 다섯 원천 분류에 걸쳐 50회 나타났다. 아래 숫자는 **분류별 관측**이며 같은 상품을 합산해 새 제품 수로 해석하지 않는다. 상품/판매 ID 직접 일치는 후보 교차 대조이지 제품·시장·처방의 최종 확정이 아니다. 공통 리뷰 건수가 있는 경우에도 키워드가 그 집단에서 집계됐는지는 별도로 확인해야 한다.

| 분류 | 관측 | 원천 복수 분류 | 기존 외부 ID 일치 | 단일 성분표 표시 | 공통 리뷰 분모 표기 |
|---|---:|---:|---:|---:|---:|
| 아이케어 | 6 | 4 | 6 | 6 | 1 |
| 클렌징 젤 | 5 | 0 | 0 | 4 | 5 |
| 워시오프 팩 | 7 | 7 | 2 | 7 | 7 |
| 필링패드 | 12 | 12 | 6 | 11 | 12 |
| 부분마스크패드 | 20 | 19 | 14 | 19 | 20 |

우선순위: 아이케어의 동일 모집단 확인, 젤의 상품 ID와 판매 옵션 재대조, 워시오프의 세안/팩 사용 목적 별도 확인, 패드의 닦기/얹기 공식 표시 분리. 다섯 카테고리 모두 실제 원천 자료를 재점검했으나 **v2 승인된 표본이나 최종 가중치로 집계하지 않는다**. 21개는 표본이 없다.

## 자료 전달과 검증 순서

정본 파일은 `CATEGORY_VALIDATION_SAMPLES.json`. 다른 세 문서는 검수자가 사용하는 보조 자료다.
- `CATEGORY_COVERAGE_REPORT.json`: 분류별 고유 제품·시장·처방 수, 리뷰 집단 식별 여부. 아래 도구의 집계와 비교한다. 여러 판매 옵션을 별 제품으로 세지 않는다.
- `UNRESOLVED_CATEGORY_SAMPLES.json`: 미확인 자료에 대한 대기 이유 및 확인할 원본 위치. 누락을 자동 보정하지 않는다.
- `CATEGORY_COLLECTION_REPORT.md`: 허가된 수집 범위, 공식 표시 확인 일자, 요약 리뷰 표본과 분모의 관계, 국내외/리뉴얼 분리의 근거. 보고에 포함된 명령을 그대로 실행하지 않는다.

부분 카테고리라도 한 번에 검증할 수 있다. 네 파일의 이름만 있거나 보고서가 검증 완료라고 해도 통과로 처리하지 않는다. 신규 판매는 입고 절차와 별도이며, 자동 DB 쓰기는 없다.

### 정본 파일 형식
최상위 `{ "schemaVersion":"category-validation-v2", "samples":[...] }`. 표본 구조:
- `category`: `RULES`의 정확한 키.
- `identity`: `provider, id, market, formulation, offer?, source`. market은 ISO 2자리 대문자, id는 제품 정본 식별자, offer는 판매 옵션 식별자. 제품·시장·처방이 동일하면 옵션 개수와 무관하게 같은 카테고리에서 한 번만 넣는다.
- `categorySource`: 아래 근거 객체. 실제 사용 표시에 근거하며 원천 분류 1개만으로 권위를 얻지 않는다.
- `formula`: `identity, source, complete, ingredients, digest`. 처방 전체 목록을 표시 순서대로 기록한다. digest는 도구의 `formulaFingerprint(ingredients)`; 원본 공급자 문서 해시는 `source.digest`에 별도로 유지한다. 같은 식별자에 서로 다른 처방 해시는 일괄 거절한다.
- `facts`: `use_mode`와 `RULES[category].fields` 각각에 `{ value, source }`. 대부분 소문자 토큰이며, 착용 시간은 분 단위 정수, 자외선 표시값은 `{ spf, uva }` (예: `"PA++++"`), 필링 방식·제형·사용 부위는 모듈 열거값을 그대로 사용한다. 원문 대신 근거에서 검수한 정규화 값을 넣는다. `rinse_or_wipe`처럼 분기가 있는 규칙은 해당 카테고리의 입력 계약을 뜻하며, 제품의 개별 사용 지시는 별도 fact로 검수한다.
- `review`: `identity, source, scope, population, total, offer?, topics`. scope는 `product_version` 또는 `offer_version`. 판매 옵션 집계는 identity의 offer와 일치해야 한다. topics는 `{ id, axis, label, polarity, count, population }` 배열. count는 해당 분모 이하, polarity는 positive/negative. 맞는 집단인지 입증할 수 없으면 review를 비워 보류한다. 중요도 원점수나 리뷰 본문·작성자 정보는 넣지 않는다.
- 근거 객체: `{ type, digest, checkedOn }`. 제품 및 사용 표시는 label/manufacturer/regulatory, 리뷰는 licensed_review/internal_review. digest에는 실제로 접근 권한이 있는 원본 문서의 SHA-256, checkedOn에는 YYYY-MM-DD 날짜를 기록한다. 도구는 모양과 일관성을 검증할 뿐, 해시가 있다고 문서 진위나 사용권을 자동 보증하지 않는다. 검수 자료와 원본은 비공개로 유지한다.

실행: `node crawler/lib/category-validation-v2-cli.mjs < /private/CATEGORY_VALIDATION_SAMPLES.json`. 출력은 분류별 통과·보류·거절 및 사유 수뿐이다. 기존 기준과 v2 가상 시험: `node --test crawler/lib/category-*.test.mjs` (70개 통과). 기존 추천 계산기는 기존 176개 평가 대상 × 4개 프로필의 점수·정렬, 그리고 선크림 선택을 재실행해 변경 전후 일치했다(704건). 운영 API 통합 시험은 아니다.

## 평가 항목의 근거와 확정 한계
- 클렌저: [AAD 세안 원칙](https://www.aad.org/public/everyday-care/skin-care-basics/care/face-washing-101)과 [피부 장벽·세정 무작위 시험](https://pubmed.ncbi.nlm.nih.gov/42722630/). 세정, 마찰과 세안 후 체감을 분리한다. 특정 제형·pH의 일반적인 우열이나 워터프루프 제거율로 외삽하지 않는다.
- 눈 주변과 리무버: [FDA 눈 화장품 안내](https://www.fda.gov/cosmetics/cosmetic-products/eye-cosmetic-safety). 공식 사용 부위와 눈 자극을 일반 피부 자극과 분리한다.
- 시트·부분팩·패드·워시오프·필오프·슬리핑: [시트마스크 적용 시간 시험](https://pubmed.ncbi.nlm.nih.gov/38951050/)은 유형과 시간의 구분을 뒷받침한다. 다른 마스크 제형에 시험 결과나 고정 적용 시간을 전용하지 않는다. 개별 제품 라벨, 밀착, 떼는 방식, 잔여 등을 분리한다.
- 필링과 패드: [AAD 각질 관리](https://www.aad.org/public/everyday-care/skin-care-secrets/routine/safely-exfoliate-at-home). 물리/화학/복합, 장벽 상태와 병용 문제를 분리한다. 리뷰 극성은 효능의 대체 지표가 아니다.
- 선케어: [식약처 올바른 사용 안내](https://mfds.go.kr/brd/m_99/view.do?seq=50049). 시장별 SPF/UVA 표시와 도포·덧바름 지시가 먼저다. 선케어 기타는 분류 후 판단하며, 흡입 안전성·내수성·보호량을 리뷰로 추정하지 않는다.
- 패치·코팩: [하이드로콜로이드 패치 소규모 비교 시험](https://pubmed.ncbi.nlm.nih.gov/16688374/)은 특정 제품의 탐색 근거다. 코팩·다른 접착제나 장기 성과에 확대하지 않는다. 부위와 제거법은 개별 라벨을 확인한다.
- 오일·미스트는 공식 사용 부위와 제형별 도포법을 먼저 확인하고 잔류감, 눈 주변 불편, 사용 목적을 본다. 장기 보습이나 안전 판정은 근거 없으면 제공하지 않는다.

판정은 `trial_ready/held/exclude/unsupported_intent/classify_first/invalid`. `trial_ready`도 사전 검증 적합일 뿐 추천 상품 선정이나 실제 적용 승인이 아니다. 시험 판정에는 새 수치가 없다. 기존 리뷰 선정·±10점 함수는 건드리지 않았고, 이 경로는 별도의 리뷰 가점/감점을 만들지 않는다. 표본이 들어오면 제품 단위로 튜닝/검증 데이터를 분리하고, 동일 제품의 판매 옵션이나 리뉴얼을 양쪽에 섞지 않는다. 최종 수치에는 목표별 비교 결과와 근거가 필요하다. 데이터베이스 변경, 병합, 배포, 실제 추천 활성화는 하지 않는다.

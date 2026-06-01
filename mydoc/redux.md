Tiếp theo, hãy để tôi xây dựng widget Redux flow diagram.---

## 1. Định nghĩa & Mục đích

**Redux là gì về bản chất?**

Redux là một *predictable state container* cho JavaScript apps — không phải chỉ cho React. Bản chất của nó là một pattern quản lý state dựa trên ba nguyên tắc bất biến:

- **Single source of truth**: toàn bộ state của app sống trong một object tree duy nhất, bên trong một Store.
- **State is read-only**: cách duy nhất để thay đổi state là dispatch một Action — một plain object mô tả *điều gì đã xảy ra*.
- **Changes are made with pure functions**: Reducer là hàm thuần túy `(previousState, action) => newState`, không có side effect, không mutate state cũ.

Redux được lấy cảm hứng từ kiến trúc **Flux** (Meta), **Elm architecture**, và **CQRS/Event Sourcing**. Martin Fowler sẽ nhận ra Redux như một dạng Event Store giản lược.

**Bài toán sinh ra Redux:**

Trước Redux, khi app React lớn dần, bạn gặp **"Prop drilling hell"** — state phải được pass qua 5–6 tầng component chỉ để 1 leaf component đọc nó. Hoặc state bị scatter khắp nơi trong local state của các component không liên quan, dẫn đến **inconsistent UI** khi hai component cùng hiển thị một dữ liệu nhưng không đồng bộ.

Redux giải quyết bằng cách tách toàn bộ **application state ra khỏi component tree**, đặt vào một "kho chứa" trung tâm. Component chỉ còn là *view* thuần túy: đọc state từ store qua selector, ghi state qua dispatch action.

---

## 2. Khi nào nên dùng (Use Cases)

**Nên dùng khi:**

Dùng Redux khi nhiều component không có quan hệ cha-con trực tiếp cần chia sẻ state (ví dụ: notification badge ở header cần biết số message unread từ chat module ở một nhánh hoàn toàn khác). Dùng khi app có **complex state transitions** cần audit trail — Redux DevTools cho phép time-travel debug, replay action, inspect state tại từng bước. Dùng khi cần **predictable side effects** cho async operations như API calls, WebSocket, cần dùng middleware như Redux Thunk hoặc Redux Saga. Dùng khi team lớn cần convention rõ ràng — Redux ép mọi người viết code theo một pattern nhất quán.

**Không nên dùng khi:**

App nhỏ với dưới 5–10 component chia sẻ state thì Context API + `useReducer` là đủ. Nếu state chỉ là server data (fetching, caching), hãy dùng React Query hoặc SWR thay vì nhét vào Redux Store — đó không phải use case của Redux. Nếu state chỉ là local UI state (modal open/close, input value), giữ nó trong component với `useState`.

**Ưu điểm:**

Debugging cực kỳ mạnh với Redux DevTools (time-travel, action log). State hoàn toàn predictable và testable. Middleware ecosystem phong phú (Thunk, Saga, Logger, Persist). Tách biệt rõ ràng giữa business logic (reducers) và UI.

**Nhược điểm:**

Boilerplate nhiều — nhất là Redux thuần. Redux Toolkit (RTK) giải quyết phần lớn vấn đề này. Learning curve cao cho người mới (actions, reducers, selectors, middleware — nhiều khái niệm cùng lúc). Có thể over-engineering cho app nhỏ.

---

## 3. Code thực tế & Cấu hình

### Setup Redux Toolkit (RTK) với Next.js / React — TypeScript

```bash
npm install @reduxjs/toolkit react-redux
```

**Cấu trúc file:**
```
src/
├── store/
│   ├── index.ts          ← Tạo store, export types
│   ├── hooks.ts          ← Typed hooks (useAppDispatch, useAppSelector)
│   └── slices/
│       ├── counterSlice.ts
│       └── cartSlice.ts
└── components/
    └── Counter.tsx
```

---

**`src/store/index.ts`** — Tạo Store trung tâm
```typescript
import { configureStore } from '@reduxjs/toolkit';
import counterReducer from './slices/counterSlice';
import cartReducer from './slices/cartSlice';

// configureStore từ RTK tự động:
// 1. Cài Redux DevTools Extension
// 2. Thêm redux-thunk middleware mặc định
// 3. Bật kiểm tra immutability (development only)
export const store = configureStore({
  reducer: {
    // Key ở đây là namespace trong global state
    // state.counter, state.cart
    counter: counterReducer,
    cart: cartReducer,
  },

  // Nếu cần add middleware tùy chỉnh (giữ lại mặc định):
  // middleware: (getDefaultMiddleware) =>
  //   getDefaultMiddleware().concat(customMiddleware),
});

// Tự động infer kiểu từ store — KHÔNG hardcode type
export type RootState = ReturnType<typeof store.getState>;
// AppDispatch biết về thunk — quan trọng khi dispatch async actions
export type AppDispatch = typeof store.dispatch;
```

---

**`src/store/hooks.ts`** — Typed hooks (quan trọng!)
```typescript
import { useDispatch, useSelector } from 'react-redux';
import type { RootState, AppDispatch } from './index';

// LUÔN dùng hook này thay vì useDispatch() thông thường
// Lý do: AppDispatch includes Thunk types, plain useDispatch thì không
// Nếu dùng plain useDispatch, TypeScript sẽ báo lỗi khi dispatch async thunks
export const useAppDispatch = () => useDispatch<AppDispatch>();

// LUÔN dùng hook này thay vì useSelector() thông thường
// Lý do: tự động bind RootState type, không cần viết (state: RootState) mỗi lần
export const useAppSelector = <T>(selector: (state: RootState) => T): T =>
  useSelector(selector);
```

---

**`src/store/slices/counterSlice.ts`** — Slice đơn giản
```typescript
import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// State interface — định nghĩa shape của slice này
interface CounterState {
  value: number;
  status: 'idle' | 'loading' | 'failed';
}

const initialState: CounterState = {
  value: 0,
  status: 'idle',
};

// createSlice = createAction + createReducer gộp lại
// RTK dùng Immer bên dưới → bạn CÓ THỂ "mutate" state trực tiếp
// thực ra Immer tạo bản copy mới — state gốc không bị thay đổi
export const counterSlice = createSlice({
  name: 'counter', // Prefix cho action type: "counter/increment"
  initialState,
  reducers: {
    // Action: counter/increment
    // PayloadAction<void> vì không nhận payload
    increment: (state) => {
      state.value += 1; // Immer cho phép "mutation" syntax
    },

    // Action: counter/decrement
    decrement: (state) => {
      state.value -= 1;
    },

    // Action: counter/incrementByAmount
    // PayloadAction<number> — payload phải là number
    incrementByAmount: (state, action: PayloadAction<number>) => {
      state.value += action.payload;
    },

    // Action: counter/reset
    reset: (state) => {
      // Cách thay thế: return object mới thay vì mutate
      // Dùng khi cần replace toàn bộ state (không chỉ update 1 field)
      return initialState;
    },
  },
});

// Export actions để dùng trong components
export const { increment, decrement, incrementByAmount, reset } =
  counterSlice.actions;

// Selectors — nên đặt ở đây để colocate với slice
// Lợi ích: nếu state shape thay đổi, chỉ sửa 1 chỗ
export const selectCount = (state: { counter: CounterState }) =>
  state.counter.value;

export const selectStatus = (state: { counter: CounterState }) =>
  state.counter.status;

export default counterSlice.reducer;
```

---

**`src/store/slices/cartSlice.ts`** — Slice với Async Thunk
```typescript
import {
  createSlice,
  createAsyncThunk,
  PayloadAction,
} from '@reduxjs/toolkit';

interface Product {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

interface CartState {
  items: Product[];
  loading: boolean;
  error: string | null;
  // Derived: tính trong selector, không lưu vào state
  // ANTI-PATTERN: lưu totalPrice vào state — dễ bị out of sync
}

const initialState: CartState = {
  items: [],
  loading: false,
  error: null,
};

// createAsyncThunk xử lý 3 lifecycle actions tự động:
// pending  → cart/fetchCart/pending
// fulfilled → cart/fetchCart/fulfilled
// rejected  → cart/fetchCart/rejected
export const fetchCart = createAsyncThunk(
  'cart/fetchCart',
  async (userId: string, { rejectWithValue }) => {
    try {
      const res = await fetch(`/api/cart/${userId}`);
      if (!res.ok) throw new Error('Failed to fetch cart');
      return (await res.json()) as Product[];
    } catch (error) {
      // rejectWithValue để truyền thông tin lỗi vào rejected payload
      // Nếu không dùng, error.message sẽ bị mất
      return rejectWithValue((error as Error).message);
    }
  }
);

export const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addItem: (state, action: PayloadAction<Product>) => {
      const existing = state.items.find((i) => i.id === action.payload.id);
      if (existing) {
        // Immer cho phép mutate — không cần spread operator
        existing.quantity += 1;
      } else {
        state.items.push(action.payload);
      }
    },

    removeItem: (state, action: PayloadAction<string>) => {
      // state.items = [...] ← vẫn được nếu muốn
      state.items = state.items.filter((i) => i.id !== action.payload);
    },

    clearCart: () => initialState, // Reset về initialState
  },

  // extraReducers xử lý actions từ bên ngoài slice (createAsyncThunk)
  // Dùng builder callback syntax — type-safe hơn object syntax cũ
  extraReducers: (builder) => {
    builder
      .addCase(fetchCart.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload; // payload là Product[] từ thunk return
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.loading = false;
        // action.payload có type unknown — cần cast
        state.error = (action.payload as string) ?? 'Unknown error';
      });
  },
});

export const { addItem, removeItem, clearCart } = cartSlice.actions;

// Memoized selector với Reselect (nếu cần tính toán phức tạp)
// Với RTK, dùng createSelector từ reselect built-in
import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '../index';

const selectCartItems = (state: RootState) => state.cart.items;

// createSelector chỉ recompute khi input thay đổi (memoization)
// Tránh re-render không cần thiết khi derived value không đổi
export const selectCartTotal = createSelector(
  selectCartItems,
  (items) => items.reduce((sum, item) => sum + item.price * item.quantity, 0)
);

export const selectCartCount = createSelector(
  selectCartItems,
  (items) => items.reduce((sum, item) => sum + item.quantity, 0)
);

export default cartSlice.reducer;
```

---

**`src/app/layout.tsx` (Next.js)** — Wrap app với Provider
```typescript
// App Router (Next.js 13+): Provider phải là Client Component
// vì Redux dùng context — không thể dùng ở Server Component
'use client';

import { Provider } from 'react-redux';
import { store } from '@/store';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* Provider đặt ở root để mọi child component đều access được store */}
        <Provider store={store}>
          {children}
        </Provider>
      </body>
    </html>
  );
}
```

---

**`src/components/Counter.tsx`** — Component sử dụng Redux
```typescript
'use client';

import { useAppSelector, useAppDispatch } from '@/store/hooks';
import {
  increment,
  decrement,
  incrementByAmount,
  reset,
  selectCount,
} from '@/store/slices/counterSlice';
import { fetchCart } from '@/store/slices/cartSlice';
import { useEffect } from 'react';

export default function Counter() {
  // useAppSelector chỉ trigger re-render khi selectCount thay đổi
  // KHÔNG re-render khi các phần khác của state thay đổi
  const count = useAppSelector(selectCount);
  const dispatch = useAppDispatch();

  useEffect(() => {
    // Dispatch async thunk giống dispatch action thường
    // Thunk nhận (dispatch, getState) và có thể làm side effects
    dispatch(fetchCart('user-123'));
  }, [dispatch]);

  return (
    <div>
      <span>{count}</span>

      {/* Dispatch synchronous action — đơn giản nhất */}
      <button onClick={() => dispatch(increment())}>+1</button>
      <button onClick={() => dispatch(decrement())}>-1</button>

      {/* Dispatch action với payload */}
      <button onClick={() => dispatch(incrementByAmount(5))}>+5</button>
      <button onClick={() => dispatch(reset())}>Reset</button>
    </div>
  );
}
```

---

**Cấu hình Redux DevTools** (không cần thêm gì với RTK):

`configureStore` tự động kết nối Redux DevTools khi `NODE_ENV !== 'production'`. Cài extension [Redux DevTools](https://chromewebstore.google.com/detail/redux-devtools/lmhkpmbekcpmknklioeibfkpmmfibljd) trên Chrome để xem action log và time-travel debug.

**`redux-persist`** nếu cần persist state qua refresh:
```typescript
// store/index.ts
import { persistStore, persistReducer } from 'redux-persist';
import storage from 'redux-persist/lib/storage'; // localStorage

const persistConfig = { key: 'root', storage, whitelist: ['cart'] };
const persistedCart = persistReducer(persistConfig, cartReducer);
```

---

## 4. Cẩm nang Phỏng vấn

**Q1: Redux có 3 nguyên tắc cơ bản là gì? Tại sao cần chúng?**

Ba nguyên tắc là Single Source of Truth, State is Read-only, và Changes via Pure Functions. Nguyên tắc 1 đảm bảo không bao giờ có hai nơi lưu cùng một dữ liệu — tránh inconsistency. Nguyên tắc 2 ép mọi state change phải đi qua action, tạo ra một audit trail: bạn luôn biết *tại sao* state thay đổi. Nguyên tắc 3 với pure function đảm bảo reducer hoàn toàn testable (không cần mock API, không có side effects), và Redux DevTools có thể replay lại lịch sử bất kỳ lúc nào.

---

**Q2: Sự khác biệt giữa Redux Thunk và Redux Saga là gì?**

Thunk là middleware đơn giản nhất: cho phép dispatch một *function* thay vì object. Function đó nhận `(dispatch, getState)` và có thể làm bất cứ thứ gì async — fetch, setTimeout, v.v. Phù hợp cho 90% use case thông thường.

Saga dùng ES6 Generator (`function*`) và model side effects như "effects declarations" — `call(api.fetch)`, `put(action)`, `take(ACTION_TYPE)`. Saga không *thực hiện* side effect, nó *mô tả* side effect cho middleware thực hiện — điều này làm Saga dễ test hơn Thunk vì bạn test description, không test actual API call. Saga cũng mạnh hơn cho complex flows: debounce, race conditions (`race()`), channel communication giữa sagas, cancel request đang chạy. Nhưng learning curve cao hơn nhiều.

Quy tắc thực tế: dùng Thunk trừ khi bạn cần cancel, debounce, hoặc coordinate nhiều async flows song song.

---

**Q3: Tại sao Reducer phải là pure function?**

Nếu reducer có side effect (gọi API, random, Date.now()), Redux DevTools không thể replay lại đúng state — replay sẽ cho kết quả khác mỗi lần vì side effect chạy lại. Nếu reducer mutate state cũ trực tiếp, React sẽ không biết state đã thay đổi vì reference vẫn là cũ (React dùng shallow comparison). Pure function đảm bảo với cùng input luôn có cùng output — điều này làm toàn bộ state tree predictable và unit-testable chỉ với `expect(reducer(state, action)).toEqual(newState)`.

---

**Q4: `useSelector` re-render component khi nào?**

`useSelector` subscribe vào store và sau mỗi dispatch, nó chạy selector function. Nếu kết quả trả về *khác* với lần trước (so sánh bằng `===`), component re-render. Vấn đề phát sinh khi selector tạo ra new object/array mỗi lần chạy — ví dụ `(state) => state.items.filter(...)` luôn trả về array mới dù content không đổi, gây re-render thừa. Giải pháp là `createSelector` từ Reselect — nó memoize kết quả, chỉ recompute khi input thực sự thay đổi.

---

**Q5: Phân biệt `action.payload` và `action.type`.**

`type` là string identifier bắt buộc — Redux dùng để biết reducer nào xử lý action này (convention: `"sliceName/actionName"`, ví dụ `"cart/addItem"`). `payload` là convention (không phải spec — FSA standard) mang data kèm theo action. RTK tự động set `action.payload` từ argument của action creator. Ngoài ra còn `action.error` (boolean) và `action.meta` cho metadata không phải business data.

---

**Q6: Scenario bug — component không re-render dù state đã thay đổi. Bạn debug thế nào?**

Nguyên nhân phổ biến nhất là reducer **mutate state trực tiếp** thay vì trả về object mới. Ví dụ `state.items.push(item); return state;` — reference không đổi nên React không biết cần re-render. Kiểm tra Redux DevTools trước: nếu action đã dispatch và state đã thay đổi trong DevTools nhưng component không update, vấn đề nằm ở selector (reference cũ). Nếu state trong DevTools không thay đổi, vấn đề nằm ở reducer đang mutate. Fix: dùng RTK với Immer (tự xử lý immutability), hoặc dùng spread: `return { ...state, items: [...state.items, item] }`.

---

**Q7: Khi nào không nên dùng Redux?**

Server state (API data) thuộc về React Query/SWR — Redux không được thiết kế cho caching, invalidation, background refetch. Local UI state (modal, form input, accordion open/close) nên ở `useState` — đưa vào Redux làm code phức tạp không cần thiết. Với app nhỏ hoặc mid-size, Context API + `useReducer` đủ dùng và ít boilerplate hơn. Dấu hiệu over-engineering: Redux store của bạn là một mirror 1:1 của server database — đó là React Query's job.

---

**Q8: RTK Query là gì và khác gì Redux Thunk?**

RTK Query là data fetching và caching layer được tích hợp trong Redux Toolkit — không cần viết thunk, reducer, hay selector cho server data nữa. Bạn định nghĩa API với `createApi`, RTK Query tự generate hooks (`useGetPostsQuery`, `useAddPostMutation`), tự handle loading/error states, tự cache và invalidate. Thunk vẫn phù hợp cho business logic phức tạp không phải server data (ví dụ: dispatch nhiều actions theo điều kiện, tương tác với WebSocket). RTK Query là Redux's answer to React Query, được tối ưu để work tốt với Redux DevTools.
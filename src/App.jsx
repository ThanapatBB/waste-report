import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { SHOW_TREND } from './lib/features'
import { DataProvider } from './lib/DataContext'
import { SelectionProvider } from './lib/SelectionContext'
import Home from './pages/Home'
import Intro from './pages/Intro'
import Trend from './pages/Trend'
import Clusters from './pages/Clusters'
import Province from './pages/Province'
import Models from './pages/Models'
import News from './pages/News'
import EscCat from './components/EscCat'
import { ScrollManager, SummaryRedirect } from './components/Navigation'

export default function App() {
  return (
    <DataProvider>
      <SelectionProvider>
        <BrowserRouter>
          <ScrollManager />
          <Routes>
            {/* หน้าเปิดแบบเล่าเรื่อง แดชบอร์ดภาพรวมย้ายไป /overview */}
            <Route path="/" element={<Intro />} />
            <Route path="/overview" element={<Home />} />
            <Route path="/trend" element={SHOW_TREND ? <Trend /> : <Navigate to="/overview" replace />} />
            <Route path="/clusters" element={<Clusters />} />
            <Route path="/province" element={<Province />} />
            <Route path="/province/:name" element={<Province />} />
            <Route path="/models" element={<Models />} />
            {/* หน้าสรุปรวมย้ายเข้าภาพรวมและหน้าจังหวัดแล้ว ลิงก์เดิมยังเข้าได้ */}
            <Route path="/summary" element={<SummaryRedirect />} />
            <Route path="/news" element={<News />} />
            {/* พิมพ์ทางเข้าที่ไม่มีอยู่จริง (เช่น /way) พากลับหน้าแรก */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <EscCat />
        </BrowserRouter>
      </SelectionProvider>
    </DataProvider>
  )
}

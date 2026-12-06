'use client';

import { useLanguage } from '@/shared/context/LanguageContext';
import { SizeGuideTabKey } from '../types';
import { MEN_CLOTHING_ROWS, WOMEN_CLOTHING_ROWS } from '../data/sizeGuideData';
import ShoeSizeGuidePanel from './ShoeSizeGuidePanel';

interface SizeGuideTabPanelsProps {
  activeTab: SizeGuideTabKey;
}

export default function SizeGuideTabPanels({ activeTab }: SizeGuideTabPanelsProps) {
  const { t } = useLanguage();

  return (
    <div className="lg:col-span-8 bg-white p-6 sm:p-8 rounded-xl border border-gray-200 shadow-xs">
      {activeTab === 'giay' && <ShoeSizeGuidePanel />}

      {activeTab === 'quan-ao' && (
        <div className="space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
              {t('size_guide.clothing.title', 'Bảng Size Quần Áo Tập Luyện & Thi Đấu')}
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              {t(
                'size_guide.clothing.subtitle',
                'Chuẩn phom dáng Regular Fit và Slim Fit thể thao'
              )}
            </p>
          </div>

          <div className="space-y-6 text-sm text-gray-700 leading-relaxed">
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">
                {t('size_guide.clothing.men_title', '1. Bảng số đo Nam (Áo & Quần thể thao)')}
              </h3>
              <div className="border border-gray-200 rounded-lg overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-700 font-semibold">
                    <tr>
                      <th className="p-3">{t('size_guide.clothing.col_size', 'Size')}</th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_height', 'Chiều cao (cm)')}
                      </th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_weight', 'Cân nặng (kg)')}
                      </th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_chest', 'Vòng ngực (cm)')}
                      </th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_waist', 'Vòng eo (cm)')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-600">
                    {MEN_CLOTHING_ROWS.map((row) => (
                      <tr key={row.size} className="hover:bg-blue-50/50">
                        <td className="p-3 font-bold text-blue-600">{row.size}</td>
                        <td className="p-3">{row.height}</td>
                        <td className="p-3">{row.weight}</td>
                        <td className="p-3">{row.chest}</td>
                        <td className="p-3">{row.waist}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">
                {t(
                  'size_guide.clothing.women_title',
                  '2. Bảng số đo Nữ (Áo thun, Bra thể thao, Quần legging)'
                )}
              </h3>
              <div className="border border-gray-200 rounded-lg overflow-x-auto">
                <table className="w-full text-xs sm:text-sm text-left">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-700 font-semibold">
                    <tr>
                      <th className="p-3">{t('size_guide.clothing.col_size', 'Size')}</th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_height', 'Chiều cao (cm)')}
                      </th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_weight', 'Cân nặng (kg)')}
                      </th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_chest', 'Vòng ngực (cm)')}
                      </th>
                      <th className="p-3">
                        {t('size_guide.clothing.col_hip', 'Vòng mông (cm)')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-gray-600">
                    {WOMEN_CLOTHING_ROWS.map((row) => (
                      <tr key={row.size} className="hover:bg-blue-50/50">
                        <td className="p-3 font-bold text-blue-600">{row.size}</td>
                        <td className="p-3">{row.height}</td>
                        <td className="p-3">{row.weight}</td>
                        <td className="p-3">{row.chest}</td>
                        <td className="p-3">{row.hip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'vot' && (
        <div className="space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
              {t(
                'size_guide.rackets.title',
                'Hướng Dẫn Chọn Thông Số Vợt Cầu Lông & Pickleball'
              )}
            </h2>
            <p className="text-xs text-gray-400 mt-1">
              {t(
                'size_guide.rackets.subtitle',
                'Lựa chọn đúng trọng lượng và chu vi cán giúp hạn chế chấn thương cổ tay'
              )}
            </p>
          </div>

          <div className="space-y-6 text-sm text-gray-700 leading-relaxed">
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">
                {t('size_guide.rackets.sec1_title', '1. Trọng lượng vợt Cầu lông (Ký hiệu chữ U)')}
              </h3>
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50/50">
                  <strong className="text-blue-600 text-sm block mb-1">
                    {t('size_guide.rackets.u3_title', '3U (85 - 89 gram)')}
                  </strong>
                  <p className="text-xs text-gray-600">
                    {t(
                      'size_guide.rackets.u3_desc',
                      'Trọng lượng đầm tay, lực đập cầu uy lực. Phù hợp cho nam giới có lực cổ tay khỏe hoặc vận động viên phong trào.'
                    )}
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50/50">
                  <strong className="text-blue-600 text-sm block mb-1">
                    {t('size_guide.rackets.u4_title', '4U (80 - 84 gram)')}
                  </strong>
                  <p className="text-xs text-gray-600">
                    <strong>
                      {t(
                        'size_guide.rackets.u4_bold',
                        'Phổ biến nhất tại Việt Nam (80% người chơi).'
                      )}
                    </strong>{' '}
                    {t(
                      'size_guide.rackets.u4_desc',
                      'Cân bằng hoàn hảo giữa tấn công đập cầu và phòng thủ phản tạt.'
                    )}
                  </p>
                </div>
                <div className="p-4 rounded-lg border border-gray-200 bg-gray-50/50">
                  <strong className="text-blue-600 text-sm block mb-1">
                    {t('size_guide.rackets.u5_title', '5U (75 - 79 gram)')}
                  </strong>
                  <p className="text-xs text-gray-600">
                    {t(
                      'size_guide.rackets.u5_desc',
                      'Trọng lượng siêu nhẹ, linh hoạt xoay sở trên lưới. Rất thích hợp cho nữ giới hoặc người mới bắt đầu tập luyện.'
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">
                {t('size_guide.rackets.sec2_title', '2. Chu vi cán tay cầm (Ký hiệu chữ G)')}
              </h3>
              <p className="text-gray-600 mb-2">
                {t(
                  'size_guide.rackets.sec2_intro',
                  'Ký hiệu số G càng lớn thì cán cầm càng nhỏ:'
                )}
              </p>
              <ul className="list-disc pl-5 space-y-1 text-gray-600 text-xs sm:text-sm">
                <li>
                  <strong>G5:</strong>{' '}
                  {t(
                    'size_guide.rackets.g5_desc',
                    'Cán tiêu chuẩn vừa vặn với kích thước bàn tay trung bình của người Việt Nam.'
                  )}
                </li>
                <li>
                  <strong>G6:</strong>{' '}
                  {t(
                    'size_guide.rackets.g6_desc',
                    'Cán nhỏ, phù hợp với người tay nhỏ hoặc người thích quấn thêm nhiều lớp bọc cán êm tay.'
                  )}
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">
                {t('size_guide.rackets.sec3_title', '3. Vợt Pickleball (Độ dày lõi và Trọng lượng)')}
              </h3>
              <div className="border border-gray-200 rounded-lg p-4 space-y-2 bg-blue-50/40">
                <p>
                  <strong>{t('size_guide.rackets.pb_light_label', '• Vợt nhẹ (7.3 - 7.8 oz):')}</strong>{' '}
                  {t(
                    'size_guide.rackets.pb_light_desc',
                    'Phù hợp cho người chơi ưu tiên kiểm soát bóng tinh tế (Dink shot), giảm mỏi khớp vai và cổ tay.'
                  )}
                </p>
                <p>
                  <strong>
                    {t('size_guide.rackets.pb_mid_label', '• Vợt trung bình (7.9 - 8.4 oz):')}
                  </strong>{' '}
                  {t(
                    'size_guide.rackets.pb_mid_desc',
                    'Lựa chọn đa năng, vừa có lực đánh sâu (Drive), vừa có độ ổn định khi đỡ bóng nhanh ở vạch Kitchen.'
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

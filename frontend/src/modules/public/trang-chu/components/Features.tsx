'use client';

import React from "react";
import { Truck, RefreshCcw, ShieldCheck, Headset } from "lucide-react";
import { useLanguage } from "@/shared/context/LanguageContext";

export default function Features() {
  const { t } = useLanguage();

  const features = [
    {
      icon: <Truck size={24} />,
      title: t("features.free_shipping_title", "Miễn phí giao hàng"),
      desc: t("features.free_shipping_desc", "Đơn hàng từ 500.000đ"),
      colorClass: "text-blue-600",
      bgClass: "bg-blue-50",
    },
    {
      icon: <RefreshCcw size={24} />,
      title: t("features.return_title", "Đổi trả 30 ngày"),
      desc: t("features.return_desc", "Thủ tục nhanh gọn, tiện lợi"),
      colorClass: "text-green-700",
      bgClass: "bg-green-50",
    },
    {
      icon: <ShieldCheck size={24} />,
      title: t("features.authentic_title", "100% Chính hãng"),
      desc: t("features.authentic_desc", "Cam kết bồi thường 200%"),
      colorClass: "text-blue-600",
      bgClass: "bg-blue-50",
    },
    {
      icon: <Headset size={24} />,
      title: t("features.hotline_title", "Hotline 24/7"),
      desc: t("features.hotline_desc", "Tư vấn tận tình 1900 6868"),
      colorClass: "text-slate-700",
      bgClass: "bg-slate-100",
    },
  ];

  return (
    <section className="bg-white border-b border-gray-100">
      <div className="w-full mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 py-8 md:py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {features.map((feature, idx) => (
            <div key={idx} className="flex items-center p-3.5 rounded-xl hover:bg-gray-50 border border-transparent hover:border-gray-100 transition-colors gap-3.5 group">
              <div className={`w-11 h-11 rounded-xl ${feature.bgClass} ${feature.colorClass} flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform`}>
                {feature.icon}
              </div>
              <div>
                <h4 className="font-bold text-gray-900 text-sm">{feature.title}</h4>
                <p className="text-xs text-gray-500 font-medium mt-0.5">{feature.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

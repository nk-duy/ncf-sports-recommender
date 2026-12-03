'use client';

import QuickAddToCartModal from '@/shared/components/QuickAddToCartModal';
import KadyMascot from './KadyMascot';
import ChatbotProductSearchTab from './ChatbotProductSearchTab';
import { useProductAdvisorChatbot } from './chatbot/useProductAdvisorChatbot';
import ChatbotHeader from './chatbot/ChatbotHeader';
import ChatbotProfileCard from './chatbot/ChatbotProfileCard';
import ChatbotMessageItem from './chatbot/ChatbotMessageItem';
import ChatbotInputFooter from './chatbot/ChatbotInputFooter';
import type { ProductAdvisorChatbotProps } from './chatbot/chatbotTypes';

export default function ProductAdvisorChatbot({
  isOpen,
  onMinimize,
  onClose,
}: ProductAdvisorChatbotProps) {
  const {
    activeTab,
    setActiveTab,
    turns,
    inputVal,
    setInputVal,
    isTyping,
    copiedCode,
    quickAddProduct,
    setQuickAddProduct,
    showProfileCard,
    setIsEditingProfile,
    effectiveNameInput,
    setDraftName,
    messagesEndRef,
    textareaRef,
    personalizedGreeting,
    quickChips,
    handleResetTurns,
    handleSaveProfile,
    handleCopyVoucher,
    sendMessage,
    handleOpenQuickAdd,
  } = useProductAdvisorChatbot(isOpen);

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed bottom-4 sm:bottom-5 right-3 sm:right-5 z-50 w-[380px] sm:w-[400px] max-w-[calc(100vw-24px)] h-[min(620px,calc(100vh-36px))] rounded-2xl shadow-2xl border border-slate-200 bg-white flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
        <ChatbotHeader
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onReset={handleResetTurns}
          onMinimize={onMinimize}
          onClose={onClose}
        />

        {/* TAB 2: TÌM SẢN PHẨM TRỰC TIẾP */}
        {activeTab === 'search' ? (
          <ChatbotProductSearchTab
            onCloseChat={onClose}
            onQuickAdd={(prod) => setQuickAddProduct(prod)}
          />
        ) : (
          /* TAB 1: HỎI TƯ VẤN AI */
          <>
            <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3 bg-slate-50/70 account-scrollbar">
              {/* Thẻ hỏi tên gọi & xưng hô cá nhân hóa hoặc Lời chào cá nhân hóa */}
              <ChatbotProfileCard
                showProfileCard={showProfileCard}
                nameInput={effectiveNameInput}
                onNameChange={setDraftName}
                onSaveProfile={handleSaveProfile}
                personalizedGreeting={personalizedGreeting}
                onEditProfile={() => setIsEditingProfile(true)}
              />

              {/* Lịch sử các lượt hỏi - đáp */}
              {turns.map((turn) => (
                <ChatbotMessageItem
                  key={turn.id}
                  turn={turn}
                  copiedCode={copiedCode}
                  onCopyVoucher={(code) => void handleCopyVoucher(code)}
                  onCloseChat={onClose}
                  onQuickAdd={handleOpenQuickAdd}
                />
              ))}

              {/* Hiệu ứng đang phân tích */}
              {isTyping && (
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0 p-0.5 shadow-2xs">
                    <KadyMascot className="w-full h-full" alt="KADY AI" />
                  </div>
                  <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-sm px-3.5 py-2.5 flex items-center gap-1 shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:120ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce [animation-delay:240ms]" />
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            <ChatbotInputFooter
              quickChips={quickChips}
              inputVal={inputVal}
              onInputChange={setInputVal}
              isTyping={isTyping}
              textareaRef={textareaRef}
              onSendMessage={(text) => void sendMessage(text)}
            />
          </>
        )}
      </div>

      {/* Modal chọn biến thể thêm nhanh vào giỏ (tự động chọn sẵn size tư vấn nếu có) */}
      <QuickAddToCartModal
        isOpen={Boolean(quickAddProduct)}
        onClose={() => setQuickAddProduct(null)}
        product={quickAddProduct}
      />
    </>
  );
}

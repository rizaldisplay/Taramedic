'use client'; // Jangan lupa tambahkan ini karena kita menggunakan useState

// import ProdukObatPage from '@/features/data-master/umum/master-farmasi/produk-obat/page';
import ProdukObatPage from '@/features/data-master/farmasi/produk-obat-kfa/page';

export default function MasterDataObatKfa() {
  // Fungsi untuk me-render komponen berdasarkan tab yang aktif
  const renderContent = () => {
        return <ProdukObatPage />;
  };

  return (
    <>   
        {/* Area Konten Dinamis */}
        <div className="mt-4 md:mt-6">
          {renderContent()}
        </div>
    </>
  );
}
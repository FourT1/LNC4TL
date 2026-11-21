// ============================================================================
// natal_ai_readings.ts — Dữ liệu & Engine Luận Giải Lá Số AI (Tab 4 & Tab 1)
// Nội dung Tiên Thiên đã được người dùng kiểm duyệt, kết hợp tổng hợp vận hạn
// theo từng tháng (tự động cập nhật khi sang tháng mới) và Nhật Vận hàng ngày.
// ============================================================================

import type { PersonId, DailyHoroscope, CoupleDayScore, LunarDateInfo, PersonProfile } from '../core/types';
import { getLunarDateInfo } from '../core/calendar_engine';
import { getDailyHoroscope, getNatalChart } from '../core/tuvi_engine';
import { scoreDayForCouple } from '../core/trach_cat_engine';
import { callMasterGatewayCompletion } from '../core/ai_chat_service';
import profilesData from './profiles.json';
import { isDefaultTLProfile } from './profile_store';

export interface AiReadingSection {
  /** Tiêu đề đầu mục (đồng bộ giữa T và L) */
  heading: string;
  /** Các đoạn luận giải chi tiết trong mục */
  paragraphs: string[];
}

export interface NatalAiReadingPayload {
  personId: PersonId;
  /** Khóa kỳ hạn theo tháng: YYYY-MM */
  periodKey: string;
  title: string;
  subtitle: string;
  sections: AiReadingSection[];
}

/** Vận hạn theo từng tháng âm/dương lịch để tự động làm mới khi kết thúc tháng */
function buildMonthlySectionForT(year: number, month: number): AiReadingSection {
  const monthLabel = `Tháng ${String(month).padStart(2, '0')}/${year}`;
  // Luận giải vận hạn tháng cho T (Nam mệnh Thiên Phủ - Hỏa Lục Cục)
  const monthlyThemes: Record<number, { work: string; finance: string; life: string }> = {
    1: {
      work: 'Khởi đầu năm mới với khí thế chủ động; các kế hoạch công nghệ và định hướng công việc dài hạn được đặt nền móng vững chắc.',
      finance: 'Tài chính đầu năm dồi dào, có lộc tích lũy nhưng cần cân đối chi tiêu lễ tết hợp lý.',
      life: 'Gia đạo ấm áp, tinh thần phấn chấn, thuận lợi cho việc du xuân và gắn kết tình thân.',
    },
    2: {
      work: 'Nhịp độ công việc tăng tốc; trí tuệ minh mẫn giúp bạn giải quyết gọn gàng các bài toán kỹ thuật phức tạp.',
      finance: 'Nguồn thu ổn định, bắt đầu xuất hiện các cơ hội hợp tác sinh lời trong trung hạn.',
      life: 'Tình cảm êm đềm, nên dành thêm thời gian nghỉ ngơi hợp lý để duy trì thể lực.',
    },
    3: {
      work: 'Có quý nhân hỗ trợ trong công việc; uy tín cá nhân được khẳng định qua các dự án trọng điểm.',
      finance: 'Tài vận khởi sắc, thích hợp để rà soát và tối ưu hóa danh mục tích sản.',
      life: 'Đời sống tinh thần cân bằng, hòa khí gia đình mang lại nguồn động lực lớn.',
    },
    4: {
      work: 'Giai đoạn cần sự tập trung cao độ; bản lĩnh điềm tĩnh của Mệnh Thiên Phủ giúp bạn vượt qua áp lực tiến độ.',
      finance: 'Giữ nguyên tắc an toàn vốn, hạn chế các khoản chi phát sinh ngoài kế hoạch.',
      life: 'Chú ý giấc ngủ và dành thời gian thư giãn cuối tuần để tái tạo năng lượng.',
    },
    5: {
      work: 'Vận trình công danh mở rộng, có cơ hội tiếp cận công nghệ mới hoặc đảm nhận trọng trách mới.',
      finance: 'Lộc chính tài vững vàng, có thể nhận thưởng hoặc thành quả từ nỗ lực trước đó.',
      life: 'Tình cảm hài hòa, thuận lợi cho những buổi hẹn hò hoặc dã ngoại đổi gió.',
    },
    6: {
      work: 'Giữa năm là lúc tổng kết và tinh chỉnh mục tiêu; sự cẩn trọng giúp bạn tránh được các sai sót nhỏ.',
      finance: 'Tài chính cân bằng, ưu tiên tích lũy vào các kênh an toàn bền vững.',
      life: 'Chú ý thanh nhiệt cơ thể trong mùa nắng nóng và duy trì thói quen vận động.',
    },
    7: {
      work: 'Làm việc theo kế hoạch đã định, tránh nóng vội thay đổi lớn; lấy sự chắc chắn làm kim chỉ nam.',
      finance: 'Quản lý chặt ngân sách, không nên cho vay mượn hoặc đầu tư mạo hiểm.',
      life: 'Giữ tâm thế an nhiên, vun đắp sự thấu hiểu và sẻ chia trong đời sống thường nhật.',
    },
    8: {
      work: 'Khí vận mùa thu mang lại sự sáng suốt; các ý tưởng sáng tạo của bạn được đánh giá cao.',
      finance: 'Tài lộc hanh thông, có dấu hiệu tăng trưởng tốt từ công việc chính.',
      life: 'Không khí gia đình vui vẻ, đầm ấm, tinh thần sảng khoái.',
    },
    9: {
      work: 'Tiến độ công việc bứt phá mạnh mẽ; khả năng điều phối và quản trị giúp mọi việc vào guồng trơn tru.',
      finance: 'Vận tài bạch vượng, thuận lợi cho việc tích lũy hoặc mua sắm thiết bị phục vụ công việc.',
      life: 'Tình cảm gắn bó sâu sắc, đời sống cá nhân nhiều niềm vui.',
    },
    10: {
      work: 'Khí vận hanh thông, công việc và các dự án tiến triển thuận buồm xuôi gió; đây là thời điểm tốt để mở rộng các mối quan hệ đối tác chất lượng.',
      finance: 'Nguồn tài chính ổn định, chi tiêu có kế hoạch, hạn chế đầu tư rủi ro hoặc cho vay mượn thiếu cam kết.',
      life: 'Gia đạo êm ấm, tinh thần thư thái, thích hợp để dành thời gian chăm chút cho người thân yêu và không gian sống.',
    },
    11: {
      work: 'Giai đoạn nước rút cuối năm đạt hiệu suất cao; kinh nghiệm tích lũy giúp bạn xử lý mọi việc nhẹ nhàng.',
      finance: 'Tài lộc tích tụ về kho Thiên Phủ, chuẩn bị nền tảng tài chính vững vàng cho cuối năm.',
      life: 'Chú ý giữ ấm cơ thể khi giao mùa và duy trì sinh hoạt điều độ.',
    },
    12: {
      work: 'Hoàn tất trọn vẹn các mục tiêu trong năm, gặt hái thành quả xứng đáng và sẵn sàng cho vận trình mới.',
      finance: 'Kho tài lộc sung túc, có khoản tích lũy và thưởng cuối năm khả quan.',
      life: 'Tận hưởng không khí sum vầy, bình yên và viên mãn.',
    },
  };

  const t = monthlyThemes[month] ?? monthlyThemes[10];
  return {
    heading: `📅 V. Vận Hạn Tháng Hiện Tại (${monthLabel})`,
    paragraphs: [
      `• Vận trình công việc: ${t.work}`,
      `• Tài lộc: ${t.finance}`,
      `• Tình cảm & Đời sống: ${t.life}`,
      `💡 Lưu ý: Bản tổng hợp vận hạn tháng sẽ tự động cập nhật sang tháng kế tiếp sau khi kết thúc tháng (khởi động lại phần mềm khi sang tháng mới để nạp luận giải mới).`,
    ],
  };
}

function buildMonthlySectionForL(year: number, month: number): AiReadingSection {
  const monthLabel = `Tháng ${String(month).padStart(2, '0')}/${year}`;
  // Luận giải vận hạn tháng cho L (Nữ mệnh Liêm Trinh miếu tại Thân - Mộc Tam Cục)
  const monthlyThemes: Record<number, { workFinance: string; life: string }> = {
    1: {
      workFinance: 'Khởi đầu năm mới với vận khí tươi sáng; cung Tài Bạch và Quan Lộc đón nhận nhiều tín hiệu cát lành, thuận lợi cho việc lập kế hoạch tích sản đầu năm.',
      life: 'Tinh thần rạng rỡ, tràn đầy năng lượng tích cực và đón nhận nhiều niềm vui bên người thân.',
    },
    2: {
      workFinance: 'Tháng sinh nhật mang lại nguồn sinh khí dồi dào; công việc trôi chảy, có lộc bất ngờ hoặc quà tặng ý nghĩa.',
      life: 'Đời sống tình cảm ngập tràn hạnh phúc, được quan tâm và yêu chiều.',
    },
    3: {
      workFinance: 'Trực giác nhạy bén giúp bạn xử lý công việc nhanh gọn, hiệu quả; tài chính duy trì đà tích lũy ổn định.',
      life: 'Tâm trạng thư thái, thích hợp chăm sóc bản thân và làm mới không gian sống.',
    },
    4: {
      workFinance: 'Công việc có bước tiến vững chắc nhờ sự chỉn chu; quản lý ngân sách khéo léo giúp khoản tiết kiệm ngày càng dày thêm.',
      life: 'Chú ý nghỉ ngơi hợp lý, tránh thức khuya để giữ gìn thần sắc tươi tắn.',
    },
    5: {
      workFinance: 'Cát tinh hội chiếu cung Quan Lộc giúp uy tín trong công việc nâng cao; tài lộc hanh thông, thuận lợi cho tích lũy dài hạn.',
      life: 'Tình cảm ngọt ngào, bình yên; những buổi trò chuyện nhẹ nhàng giúp tâm hồn thêm thư thái.',
    },
    6: {
      workFinance: 'Giữ nhịp độ làm việc cân bằng, ưu tiên chất lượng hơn số lượng; tài chính vững vàng, an toàn.',
      life: 'Dành thời gian thư giãn, dưỡng sinh và chăm sóc sức khỏe mùa hè.',
    },
    7: {
      workFinance: 'Thận trọng trong các giao dịch lớn, ưu tiên giữ tiền mặt hoặc tích sản an toàn như vàng nhẫn 9999.',
      life: 'Giữ tâm thế nhẹ nhàng, buông bỏ những lo âu vụn vặt để đón nhận sự an yên.',
    },
    8: {
      workFinance: 'Vận trình thu hoạch tốt đẹp; công việc thuận lợi, có cơ hội gia tăng thu nhập và tích lũy tài sản.',
      life: 'Mùa thu mang lại cảm xúc lãng mạn, đời sống tinh thần phong phú và ấm áp.',
    },
    9: {
      workFinance: 'Khả năng tổ chức và quản lý tài chính phát huy tối đa; các kế hoạch cá nhân đều đạt kết quả như ý.',
      life: 'Sức khỏe ổn định, tinh thần vui vẻ, gia đạo hòa thuận.',
    },
    10: {
      workFinance: 'Tháng này vận khí tài lộc của bạn rất vượng, linh cảm tài chính nhạy bén, thích hợp để cân đối tích lũy (như vàng nhẫn 9999 hoặc tài sản an toàn).',
      life: 'Đời sống tình cảm đong đầy ngọt ngào, được người bạn đời hết lòng yêu thương, trân trọng; tinh thần phấn chấn, rạng ngời.',
    },
    11: {
      workFinance: 'Công việc cuối năm đi vào quỹ đạo ổn định; cách cục Vũ Phủ Lộc Tồn giúp tài khố vững vàng, sung túc.',
      life: 'Chú ý giữ ấm cơ thể và dành thời gian tận hưởng những sở thích cá nhân.',
    },
    12: {
      workFinance: 'Tổng kết năm với thành quả tài chính và sự nghiệp viên mãn; khoản tích lũy tăng trưởng vững chắc.',
      life: 'Tâm hồn an vui, đón nhận trọn vẹn sự yêu thương và sum vầy cuối năm.',
    },
  };

  const t = monthlyThemes[month] ?? monthlyThemes[10];
  return {
    heading: `📅 V. Vận Hạn Tháng Hiện Tại (${monthLabel})`,
    paragraphs: [
      `• Công việc & Tài chính: ${t.workFinance}`,
      `• Tình cảm & Đời sống: ${t.life}`,
      `💡 Lưu ý: Bản tổng hợp vận hạn tháng sẽ tự động cập nhật sang tháng kế tiếp sau khi kết thúc tháng (khởi động lại phần mềm khi sang tháng mới để nạp luận giải mới).`,
    ],
  };
}

/**
 * Tạo nội dung Luận giải Lá số AI chuẩn hóa cho T hoặc L theo tháng hiện tại.
 * 4 đầu mục đầu tiên là Tiên Thiên bất biến đã duyệt; mục V là Vận hạn tháng hiện tại.
 */
export function buildNatalMonthlyReading(
  personId: PersonId,
  year: number = new Date().getFullYear(),
  month: number = new Date().getMonth() + 1
): NatalAiReadingPayload {
  const periodKey = `${year}-${String(month).padStart(2, '0')}`;
  const currentProfile = (personId === 'T' ? profilesData.T : profilesData.L) as PersonProfile;

  // Nếu đang xem thành viên thứ 3, 4, 5 hoặc cặp đôi mới (khác ngày sinh gốc của T & L)
  if (!isDefaultTLProfile(personId)) {
    try {
      const chart = getNatalChart(currentProfile);
      const interp = chart.interpretation;
      const personality = interp?.personality ?? [];
      const careerFinance = [...(interp?.career ?? []), ...(interp?.finance ?? [])];
      const love = interp?.love ?? [];
      const lifestyle = interp?.lifestyle ?? [];
      const monthlySection =
        personId === 'T' ? buildMonthlySectionForT(year, month) : buildMonthlySectionForL(year, month);
      return {
        personId,
        periodKey,
        title: `Luận Giải Lá Số AI — ${currentProfile.name}`,
        subtitle: `Sinh ngày ${currentProfile.solarBirthDate} • Mệnh chủ ${chart.soul} • Thân chủ ${chart.body} • ${chart.fiveElement}`,
        sections: [
          {
            heading: '🔮 I. Tổng Quan Cách Cục & Khí Chất Bản Mệnh',
            paragraphs:
              personality.length > 0
                ? personality.map((p) => `• ${p}`)
                : [`• Bản mệnh ${chart.fiveElement}, Mệnh chủ ${chart.soul}, Thân chủ ${chart.body}.`],
          },
          {
            heading: '💼 II. Công Danh, Sự Nghiệp & Tài Bạch',
            paragraphs:
              careerFinance.length > 0
                ? careerFinance.map((p) => `• ${p}`)
                : ['• Sự nghiệp và tài chính phát triển ổn định theo vận trình đại hạn.'],
          },
          {
            heading: '💖 III. Tình Duyên & Cung Phu Thê',
            paragraphs:
              love.length > 0
                ? love.map((p) => `• ${p}`)
                : ['• Trọng tình nghĩa, hướng về sự hòa thuận và sẻ chia trong gia đạo.'],
          },
          {
            heading: '🌿 IV. Sức Khỏe & Lời Khuyên Tu Dưỡng',
            paragraphs:
              lifestyle.length > 0
                ? lifestyle.map((p) => `• ${p}`)
                : ['• Giữ nhịp sinh hoạt điều độ, cân bằng giữa công việc và nghỉ ngơi.'],
          },
          monthlySection,
        ],
      };
    } catch {
      // Fallback xuống bên dưới nếu không tạo được lá số động
    }
  }

  if (personId === 'T') {
    return {
      personId: 'T',
      periodKey,
      title: `Luận Giải Lá Số AI — ${profilesData.T.name}`,
      subtitle: 'Sinh ngày 05/01/2000 (29/11 Kỷ Mão) • Giờ Sửu (01h–03h) • Mệnh Thiên Phủ • Hỏa Lục Cục',
      sections: [
        {
          heading: '🔮 I. Tổng Quan Cách Cục & Khí Chất Bản Mệnh',
          paragraphs: [
            '• Cách cục: Mệnh tọa Thiên Phủ đắc địa tại Sửu, Thân cư Phúc Đức có cách "Vũ Tham đồng hành" miếu địa. Thiên Phủ là Nam Đẩu đệ nhất tinh, lệnh tinh tài khố, tượng trưng cho sự trầm ổn, bao dung, độ lượng và tư chất lãnh đạo.',
            '• Khí chất: Bạn là người điềm tĩnh, có chiều sâu, giữ chữ tín làm đầu, đối nhân xử thế chuẩn mực. Trước các biến động, bạn luôn giữ được sự sáng suốt, làm việc có kế hoạch, không vội vàng nhưng bền bỉ và chắc chắn.',
          ],
        },
        {
          heading: '💼 II. Công Danh, Sự Nghiệp & Tài Bạch',
          paragraphs: [
            '• Cung Mệnh giữ chìa khóa "Thiên Phủ" kết hợp Thân cư Phúc Đức có Vũ Khúc - Tham Lang đắc vị mang lại vận trình hậu phát cực kỳ rực rỡ. Thời trẻ là giai đoạn tích lũy tri thức và kinh nghiệm, càng về trung vận và hậu vận thì tài chính càng dồi dào, điền sản tích lũy vững chãi.',
            '• Bản mệnh rất có duyên với các lĩnh vực quản lý, công nghệ, tài chính, đầu tư hoặc điều hành kinh doanh độc lập.',
          ],
        },
        {
          heading: '💖 III. Tình Duyên & Cung Phu Thê',
          paragraphs: [
            '• Cung Phu Thê đóng tại Hợi có cặp sao Liêm Trinh (Bình) – Phá Quân (Hãm). Trong Tử Vi, Liêm Phá cư thê biểu thị mẫu người bạn đời cá tính, quyết đoán, thông minh và có nét thu hút riêng biệt.',
            '• Đường tình duyên thời trẻ có thể trải qua thử thách hoặc yêu cầu cả hai phải thấu hiểu, tôn trọng không gian riêng của nhau. Khi đã lập gia đình, chìa khóa hạnh phúc bền vững của bạn là sự lắng nghe, nhường nhịn và dùng sự điềm đạm của Mệnh Thiên Phủ để làm chỗ dựa bình yên vững chắc cho đối phương.',
          ],
        },
        {
          heading: '🌿 IV. Sức Khỏe & Lời Khuyên Tu Dưỡng',
          paragraphs: [
            '• Chú ý chăm sóc hệ tiêu hóa, dạ dày, tránh thức khuya hoặc áp lực công việc dồn ứ. Giữ tâm thế khoan dung, an định sẽ là liều thuốc phong thủy tốt nhất để kích hoạt phúc lộc cung Mệnh.',
          ],
        },
        buildMonthlySectionForT(year, month),
      ],
    };
  }

  return {
    personId: 'L',
    periodKey,
    title: `Luận Giải Lá Số AI — ${profilesData.L.name}`,
    subtitle: 'Sinh ngày 11/02/2003 (11/01 Quý Mùi) • Giờ Ngọ (11h–13h) • Mệnh Liêm Trinh • Mộc Tam Cục',
    sections: [
      {
        heading: '🔮 I. Tổng Quan Cách Cục & Khí Chất Bản Mệnh',
        paragraphs: [
          '• Cách cục "Hùng Tú Triều Viên": Mệnh đóng tại Thân có Liêm Trinh miếu địa. Đây là cách cục danh giá bậc nhất dành cho nữ giới: thông minh, sắc sảo, cương trực, đoan trang và toát lên khí chất quý phái đầy thu hút.',
          '• Khí chất: Bạn là người độc lập, nhạy bén, có mắt thẩm mỹ và trực giác chuẩn xác. Bạn nhìn nhận vấn đề nhanh, hành xử dứt khoát nhưng nội tâm rất chân thành, coi trọng tình nghĩa và giàu đức hy sinh cho gia đình.',
        ],
      },
      {
        heading: '💼 II. Công Danh, Sự Nghiệp & Tài Bạch',
        paragraphs: [
          '• Thân cư Tài Bạch hội tụ Tử Vi, Thiên Tướng gặp Tả Phù, Văn Xương; cung Quan Lộc sở hữu thế đứng vàng Vũ Khúc, Thiên Phủ gặp Lộc Tồn ("Vũ Phủ Lộc Tồn" tối quý).',
          '• Đây là lá số của người phụ nữ có năng lực tự chủ tài chính vượt trội, có tài quản lý ngân sách và sinh sôi tài sản (đặc biệt rất bén duyên với tích lũy vàng bạc, tài sản an toàn). Trong sự nghiệp, bạn có uy tín, được đồng nghiệp và cấp trên nể trọng, luôn giữ vai trò trụ cột đáng tin cậy.',
        ],
      },
      {
        heading: '💖 III. Tình Duyên & Cung Phu Thê',
        paragraphs: [
          '• Cung Phu Thê đóng tại Ngọ có Thất Sát vượng địa. Trong lá số nữ mệnh, Thất Sát cư phối là hình ảnh người bạn đời có cá tính mạnh mẽ, cương nghị, tài giỏi, có bản lĩnh đứng mũi chịu sào và có chí lớn trong sự nghiệp.',
          '• Bạn đời của bạn là người có tính cách nam tính, trách nhiệm và luôn bảo bọc gia đình. Đời sống hôn nhân cần sự khéo léo trong giao tiếp; bản tính đoan trang, dịu dàng của bạn chính là điểm tựa mềm mại giúp cân bằng tính khí quyết liệt của người bạn đời, tạo nên gia đạo vững như bàn thạch.',
        ],
      },
      {
        heading: '🌿 IV. Sức Khỏe & Lời Khuyên Tu Dưỡng',
        paragraphs: [
          '• Chú ý chăm sóc tuần hoàn máu, mắt và giấc ngủ; hạn chế lo nghĩ dồn dập hoặc ôm đồm việc người khác. Dành thêm thời gian nghỉ ngơi, chăm sóc làn da và nuôi dưỡng nguồn năng lượng an vui từ bên trong.',
        ],
      },
      buildMonthlySectionForL(year, month),
    ],
  };
}

// ---------------------------------------------------------------------------
// Luận Giải Nhật Vận AI (Dành cho Panel rộng ở đáy Tab 1 - Hôm Nay)
// ---------------------------------------------------------------------------

export interface DailyAiPersonReading {
  personId: PersonId;
  name: string;
  avatar: string;
  score: number;
  menhSummary: string;
  workFinance: string;
  emotionHealth: string;
  actionTip: string;
}

export interface DailyAiReadingResult {
  dateStr: string;
  dayCanChi: string;
  overallEnergy: string;
  readingT: DailyAiPersonReading;
  readingL: DailyAiPersonReading;
  coupleAdvice: string;
}

function summarizeDailyForPerson(
  personId: PersonId,
  lunarInfo: LunarDateInfo,
  horoscope: DailyHoroscope | null,
  personScore: number
): DailyAiPersonReading {
  const profile = personId === 'T' ? profilesData.T : profilesData.L;
  const overlays = horoscope?.daily?.palaceOverlays ?? [];

  // Lấy một số sao lưu tiêu biểu trong ngày
  const allStars: string[] = [];
  const allMutagens: string[] = [];
  for (const ov of overlays.slice(0, 4)) {
    for (const s of ov.stars) {
      if (s.name && allStars.length < 4) allStars.push(s.name);
    }
    for (const m of ov.mutagens) {
      if (m && allMutagens.length < 2) allMutagens.push(m);
    }
  }

  const starText =
    allStars.length > 0
      ? `Sao lưu hội chiếu nổi bật: ${allStars.join(', ')}`
      : `Khí vận ngày ${lunarInfo.dayCanChi} vận chuyển ổn định`;

  if (personId === 'T') {
    const workFinance =
      personScore >= 75
        ? 'Nhật vận rất thuận lợi cho công việc kỹ thuật, lập trình, ra quyết định tài chính hoặc ký kết thỏa thuận. Tư duy mạch lạc, dễ đạt hiệu suất cao.'
        : personScore >= 55
        ? 'Công việc tiến triển đều đặn theo kế hoạch. Nên ưu tiên hoàn thành các hạng mục đang dang dở, chi tiêu có kiểm soát.'
        : 'Hôm nay nên lấy sự điềm tĩnh của Mệnh Thiên Phủ làm gốc; cẩn trọng khi xử lý dữ liệu quan trọng và hạn chế giao dịch tài chính mạo hiểm.';

    const emotionHealth =
      lunarInfo.isHuangDao
        ? 'Tinh thần minh mẫn, tràn đầy hứng khởi; thích hợp vận động nhẹ hoặc trò chuyện thư giãn.'
        : 'Tránh làm việc liên tục quá lâu trước màn hình; nên nghỉ giải lao ngắn để bảo vệ mắt và dạ dày.';

    const actionTip =
      lunarInfo.yiList.length > 0
        ? `Nên ưu tiên: ${lunarInfo.yiList.slice(0, 3).join(', ')}. Khung giờ cát lành: Giờ Thìn (07h–09h) & Giờ Thân (15h–17h).`
        : 'Giữ nhịp sinh hoạt điều độ, ưu tiên hoàn thiện việc trọng tâm vào buổi sáng.';

    return {
      personId: 'T',
      name: profile.name,
      avatar: profile.avatar,
      score: personScore,
      menhSummary: `${starText} trên nền Mệnh Thiên Phủ (Hỏa Lục Cục).`,
      workFinance,
      emotionHealth,
      actionTip,
    };
  }

  // Cho L (Mệnh Liêm Trinh miếu tại Thân - Mộc Tam Cục)
  const workFinance =
    personScore >= 75
      ? 'Cách cục Tử Phủ Vũ Tướng đắc khí trong ngày giúp trực giác tài chính của bạn cực kỳ nhạy bén; rất tốt cho việc quản lý ngân sách, tích sản hoặc triển khai ý tưởng mới.'
      : personScore >= 55
      ? 'Công việc và tài chính duy trì nhịp độ ổn định. Sự tỉ mỉ, chỉn chu giúp bạn xử lý êm đẹp mọi đầu việc trong ngày.'
      : 'Hôm nay nên ưu tiên sự an toàn, tránh vội vàng mua sắm lớn hoặc ôm đồm nhiều việc cùng lúc.';

  const emotionHealth =
    lunarInfo.isHuangDao
      ? 'Khí sắc tươi tắn, tâm trạng vui vẻ, dễ đón nhận tin vui hoặc lời khen ngợi từ mọi người xung quanh.'
      : 'Nên dành thời gian nghỉ ngơi sớm, uống đủ nước ấm và thư giãn tinh thần vào buổi tối.';

  const actionTip =
    lunarInfo.yiList.length > 0
      ? `Nên ưu tiên: ${lunarInfo.yiList.slice(0, 3).join(', ')}. Khung giờ cát lành: Giờ Tỵ (09h–11h) & Giờ Dậu (17h–19h).`
      : 'Giữ tâm thế nhẹ nhàng, ưu tiên các công việc sáng tạo và chăm sóc bản thân.';

  return {
    personId: 'L',
    name: profile.name,
    avatar: profile.avatar,
    score: personScore,
    menhSummary: `${starText} trên nền Mệnh Liêm Trinh (Mộc Tam Cục).`,
    workFinance,
    emotionHealth,
    actionTip,
  };
}

/**
 * Tổng hợp Luận giải Nhật Vận AI cho ngày đang chọn tại Tab 1.
 */
export function buildDailyAiReading(date: Date): DailyAiReadingResult {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const dateStr = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  const lunarInfo = getLunarDateInfo(y, m, d);
  const coupleScore: CoupleDayScore = scoreDayForCouple(y, m, d);

  let horoT: DailyHoroscope | null = null;
  let horoL: DailyHoroscope | null = null;
  try {
    horoT = getDailyHoroscope(profilesData.T as any, dateStr);
  } catch {
    horoT = null;
  }
  try {
    horoL = getDailyHoroscope(profilesData.L as any, dateStr);
  } catch {
    horoL = null;
  }

  const overallEnergy = `🧙‍♂️ Đại Sư Tử Vi bấm độn ngày ${lunarInfo.dayCanChi} (${lunarInfo.lunarDayName} ${lunarInfo.lunarMonthName}), Trực ${lunarInfo.zhi}, Sao ${lunarInfo.xiu} (${
    lunarInfo.isHuangDao ? 'Hoàng Đạo Cát Khánh — Thiên thời địa lợi hội tụ' : 'Hắc Đạo — Bậc trí giả lấy tĩnh chế động'
  }). Chỉ số hòa hợp thiên khí đạt ${coupleScore.combined.overall}/100.`;

  const readingT = summarizeDailyForPerson('T', lunarInfo, horoT, coupleScore.scoreT.overall);
  const readingL = summarizeDailyForPerson('L', lunarInfo, horoL, coupleScore.scoreL.overall);

  const coupleAdvice =
    coupleScore.combined.overall >= 75
      ? 'Dưới góc nhìn phong thủy huyền không, hôm nay khí Mộc – Hỏa tương sinh đắc vị. Hai đương số rất thuận để bàn định đại sự, ký kết kế hoạch tài chính hoặc tích lũy vàng 9999.'
      : coupleScore.combined.overall >= 55
      ? 'Khí vận gia đạo hôm nay bình hòa, êm ấm; giữ chữ Hòa làm quý, buổi tối quây quần bên nhau sẽ kích hoạt mạnh mẽ cung Phúc Đức và Điền Trạch.'
      : 'Hôm nay sao lưu biến chuyển nhanh, mỗi người nên giữ sự điềm đạm của bậc đại khí; nhường nhịn một câu vào giờ Dậu – Tuất (17h–21h) sẽ hóa giải mọi xung khắc nhỏ thành đại cát.';

  return {
    dateStr,
    dayCanChi: lunarInfo.dayCanChi,
    overallEnergy,
    readingT,
    readingL,
    coupleAdvice,
  };
}

/**
 * Tự động luận giải Nhật Vận theo ngày qua Chuyên Gia Tử Vi AI (gemini-argon Gateway)
 * mà không cần người dùng đặt câu hỏi, có cache theo ngày.
 */
export async function fetchMasterDailyAiReading(date: Date): Promise<DailyAiReadingResult> {
  const base = buildDailyAiReading(date);
  // Khóa cache gắn chặt vào ngày + ngày sinh + giờ sinh + tên để tránh rò rỉ chéo giữa các gia đình / hồ sơ đã sửa
  const profileFingerprint = `${profilesData.T.id}_${profilesData.T.name}_${profilesData.T.solarBirthDate}_${profilesData.T.birthTimeIndex}__${profilesData.L.id}_${profilesData.L.name}_${profilesData.L.solarBirthDate}_${profilesData.L.birthTimeIndex}`;
  const cacheStorageKey = `lnc4tl:master_daily_ai_v2:${base.dateStr}:${profileFingerprint}`;

  try {
    const cached = localStorage.getItem(cacheStorageKey);
    if (cached) {
      return JSON.parse(cached) as DailyAiReadingResult;
    }
  } catch {
    // ignore
  }

  try {
    const prompt = [
      `Hãy tự động bấm độn Nhật Vận ngày ${base.dateStr} (Ngày ${base.dayCanChi}) cho 2 đương số:`,
      `1. ${base.readingT.name} (${profilesData.T.solarBirthDate}) — Điểm ngày: ${base.readingT.score}/100. ${base.readingT.menhSummary}`,
      `2. ${base.readingL.name} (${profilesData.L.solarBirthDate}) — Điểm ngày: ${base.readingL.score}/100. ${base.readingL.menhSummary}`,
      `Trả về đúng định dạng JSON thuần (không bọc markdown) có các trường: {"overallEnergy":"...","workFinanceT":"...","emotionHealthT":"...","actionTipT":"...","workFinanceL":"...","emotionHealthL":"...","actionTipL":"...","coupleAdvice":"..."}`,
    ].join('\n');

    const res = await callMasterGatewayCompletion({
      messages: [{ role: 'user', content: prompt }],
    });

    if (res.ok && res.content) {
      const cleaned = res.content.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
      const parsed = JSON.parse(cleaned);
      const upgraded: DailyAiReadingResult = {
        ...base,
        overallEnergy: parsed.overallEnergy || base.overallEnergy,
        readingT: {
          ...base.readingT,
          workFinance: parsed.workFinanceT || base.readingT.workFinance,
          emotionHealth: parsed.emotionHealthT || base.readingT.emotionHealth,
          actionTip: parsed.actionTipT || base.readingT.actionTip,
        },
        readingL: {
          ...base.readingL,
          workFinance: parsed.workFinanceL || base.readingL.workFinance,
          emotionHealth: parsed.emotionHealthL || base.readingL.emotionHealth,
          actionTip: parsed.actionTipL || base.readingL.actionTip,
        },
        coupleAdvice: parsed.coupleAdvice || base.coupleAdvice,
      };
      try {
        localStorage.setItem(cacheStorageKey, JSON.stringify(upgraded));
      } catch {
        // ignore
      }
      return upgraded;
    }
  } catch {
    // Fallback mượt về bản luận tự động chuẩn của Đại Sư
  }

  return base;
}

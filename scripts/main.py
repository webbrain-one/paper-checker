#!/usr/bin/env python3
"""
论文格式化主入口
用法: python main.py <template_file> <thesis_file> <output_file>
"""

import sys
import os
import json

# 添加脚本目录到路径
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from parsers.template_parser import parse_template
from parsers.thesis_parser import parse_thesis
from renderers.thesis_renderer import render_thesis


def main():
    if len(sys.argv) < 4:
        print("用法: python main.py <模板文件> <论文文件> <输出文件>")
        print("示例: python main.py template.docx thesis.docx output.docx")
        sys.exit(1)
    
    template_file = sys.argv[1]
    thesis_file = sys.argv[2]
    output_file = sys.argv[3]
    
    # 检查文件是否存在
    if not os.path.exists(template_file):
        print(f"❌ 模板文件不存在: {template_file}")
        sys.exit(1)
    
    if not os.path.exists(thesis_file):
        print(f"❌ 论文文件不存在: {thesis_file}")
        sys.exit(1)
    
    try:
        print("=" * 50)
        print("论文格式化系统 v7")
        print("=" * 50)
        
        # 第一步：解析模板
        print(f"\n[1/3] 解析模板: {os.path.basename(template_file)}")
        styles = parse_template(template_file)
        print(f"  ✅ 模板名称: {styles.name}")
        print(f"  ✅ 页面尺寸: {styles.page.width_cm:.1f} x {styles.page.height_cm:.1f} cm")
        print(f"  ✅ 页边距: 上{styles.page.margin_top_cm:.1f} 下{styles.page.margin_bottom_cm:.1f} 左{styles.page.margin_left_cm:.1f} 右{styles.page.margin_right_cm:.1f} cm")
        print(f"  ✅ 正文字体: {styles.body.font.chinese_font} {styles.body.font.size_pt}pt")
        print(f"  ✅ 行距: {styles.body.line_spacing}倍")
        
        # 第二步：解析论文
        print(f"\n[2/3] 解析论文: {os.path.basename(thesis_file)}")
        thesis = parse_thesis(thesis_file)
        print(f"  ✅ 标题: {thesis.cover.title[:30]}..." if len(thesis.cover.title) > 30 else f"  ✅ 标题: {thesis.cover.title}")
        print(f"  ✅ 学院: {thesis.cover.college}")
        print(f"  ✅ 专业: {thesis.cover.major}")
        print(f"  ✅ 姓名: {thesis.cover.student_name}")
        print(f"  ✅ 学号: {thesis.cover.student_id}")
        print(f"  ✅ 导师: {thesis.cover.supervisor}")
        print(f"  ✅ 章节数: {len(thesis.sections)}")
        print(f"  ✅ 图片数: {len(thesis.images)}")
        print(f"  ✅ 表格数: {len(thesis.tables)}")
        print(f"  ✅ 参考文献: {len(thesis.references)}")
        
        # 第三步：渲染文档
        print(f"\n[3/3] 渲染文档: {os.path.basename(output_file)}")
        render_thesis(thesis, styles, output_file)
        
        # 输出文件信息
        file_size = os.path.getsize(output_file)
        print(f"  ✅ 文件大小: {file_size / 1024:.1f} KB")
        
        print("\n" + "=" * 50)
        print("✅ 处理完成!")
        print(f"输出文件: {output_file}")
        print("=" * 50)
        
    except Exception as e:
        print(f"\n❌ 处理失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()

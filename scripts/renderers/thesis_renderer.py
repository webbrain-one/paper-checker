#!/usr/bin/env python3
"""
模板渲染器 - 根据模板样式 + 论文内容生成新文档
"""

import sys
import os
import json
from typing import Dict, Any
from io import BytesIO

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from docx import Document
from docx.shared import Pt, Cm, Twips, RGBColor, Emu
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn

from models.semantic import (
    ThesisStructure, TemplateStyles, ParagraphStyle, FontStyle,
    HeadingLevel, ImageInfo
)
from parsers.template_parser import parse_template
from parsers.thesis_parser import parse_thesis


def render_thesis(thesis: ThesisStructure, styles: TemplateStyles, output_path: str):
    """渲染论文"""
    doc = Document()
    
    # 设置页面
    setup_page(doc, styles)
    
    # 设置默认样式
    setup_default_styles(doc, styles)
    
    # 添加封面
    add_cover(doc, thesis.cover, styles)
    
    # 添加分页符
    doc.add_page_break()
    
    # 添加中文摘要
    add_abstract(doc, thesis.abstract_cn, styles, is_english=False)
    
    # 添加英文摘要
    add_abstract(doc, thesis.abstract_en, styles, is_english=True)
    
    # 添加分页符
    doc.add_page_break()
    
    # 添加章节
    for section in thesis.sections:
        add_section(doc, section, styles)
    
    # 添加参考文献
    if thesis.references:
        add_references(doc, thesis.references, styles)
    
    # 添加致谢
    if thesis.acknowledgments:
        add_acknowledgments(doc, thesis.acknowledgments, styles)
    
    # 保存文档
    doc.save(output_path)


def setup_page(doc: Document, styles: TemplateStyles):
    """设置页面"""
    section = doc.sections[0]
    section.page_width = Cm(styles.page.width_cm)
    section.page_height = Cm(styles.page.height_cm)
    section.top_margin = Cm(styles.page.margin_top_cm)
    section.bottom_margin = Cm(styles.page.margin_bottom_cm)
    section.left_margin = Cm(styles.page.margin_left_cm)
    section.right_margin = Cm(styles.page.margin_right_cm)


def setup_default_styles(doc: Document, styles: TemplateStyles):
    """设置默认样式"""
    style = doc.styles['Normal']
    apply_font_style(style.font, styles.body.font)
    style.paragraph_format.line_spacing = styles.body.line_spacing
    if styles.body.first_line_indent_pt > 0:
        style.paragraph_format.first_line_indent = Pt(styles.body.first_line_indent_pt)


def apply_font_style(font, font_style: FontStyle):
    """应用字体样式"""
    font.name = font_style.chinese_font
    font.size = Pt(font_style.size_pt)
    font.bold = font_style.bold
    font.italic = font_style.italic
    
    # 设置中文字体
    if hasattr(font, '_element'):
        rPr = font._element
        rFonts = rPr.find(qn('w:rFonts'))
        if rFonts is None:
            rFonts = rPr.makeelement(qn('w:rFonts'), {})
            rPr.append(rFonts)
        rFonts.set(qn('w:eastAsia'), font_style.chinese_font)
        rFonts.set(qn('w:ascii'), font_style.english_font)
        rFonts.set(qn('w:hAnsi'), font_style.english_font)


def apply_paragraph_style(paragraph, pstyle: ParagraphStyle):
    """应用段落样式"""
    pf = paragraph.paragraph_format
    pf.line_spacing = pstyle.line_spacing
    
    if pstyle.first_line_indent_pt > 0:
        pf.first_line_indent = Pt(pstyle.first_line_indent_pt)
    
    if pstyle.space_before_pt > 0:
        pf.space_before = Pt(pstyle.space_before_pt)
    
    if pstyle.space_after_pt > 0:
        pf.space_after = Pt(pstyle.space_after_pt)
    
    if pstyle.alignment == 'center':
        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
    elif pstyle.alignment == 'right':
        paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    elif pstyle.alignment == 'justify':
        paragraph.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY


def add_cover(doc: Document, cover, styles: TemplateStyles):
    """添加封面"""
    # 标题
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(cover.title or '论文题目')
    apply_font_style(run.font, styles.cover_title.font)
    apply_paragraph_style(p, styles.cover_title)
    
    # 空行
    doc.add_paragraph()
    
    # 封面字段
    fields = [
        ('题　　目', cover.title),
        ('学　　院', cover.college),
        ('专　　业', cover.major),
        ('姓　　名', cover.student_name),
        ('学　　号', cover.student_id),
        ('学习年限', cover.study_period),
        ('指导教师', cover.supervisor),
        ('申请学位', cover.degree),
    ]
    
    for label, value in fields:
        p = doc.add_paragraph()
        
        # 标签
        run_label = p.add_run(label + '　')
        apply_font_style(run_label.font, styles.cover_label.font)
        run_label.bold = True
        
        # 内容
        run_value = p.add_run(value or '____________________')
        apply_font_style(run_value.font, styles.cover_content.font)
    
    # 空行
    doc.add_paragraph()
    doc.add_paragraph()
    
    # 日期
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(cover.date or '二○二四年五月')
    apply_font_style(run.font, styles.cover_content.font)


def add_abstract(doc: Document, abstract, styles: TemplateStyles, is_english: bool):
    """添加摘要"""
    # 标题
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    
    title_style = styles.en_abstract_title if is_english else styles.abstract_title
    title_text = abstract.title or ('Abstract' if is_english else '摘　要')
    
    run = p.add_run(title_text)
    apply_font_style(run.font, title_style.font)
    apply_paragraph_style(p, title_style)
    
    # 内容
    if abstract.content:
        p = doc.add_paragraph()
        content_style = styles.en_abstract_content if is_english else styles.abstract_content
        
        run = p.add_run(abstract.content)
        apply_font_style(run.font, content_style.font)
        apply_paragraph_style(p, content_style)
    
    # 关键词
    if abstract.keywords:
        p = doc.add_paragraph()
        
        label_text = 'Keywords: ' if is_english else '关键词：'
        run_label = p.add_run(label_text)
        apply_font_style(run_label.font, styles.abstract_keywords_label.font)
        run_label.bold = True
        
        kw_text = '; '.join(abstract.keywords) if is_english else '；'.join(abstract.keywords)
        run_kw = p.add_run(kw_text)
        apply_font_style(run_kw.font, styles.abstract_keywords_content.font)


def add_section(doc: Document, section, styles: TemplateStyles):
    """添加章节"""
    # 标题
    p = doc.add_paragraph()
    
    if section.level == HeadingLevel.H1:
        heading_style = styles.h1
    elif section.level == HeadingLevel.H2:
        heading_style = styles.h2
    else:
        heading_style = styles.h3
    
    run = p.add_run(section.title)
    apply_font_style(run.font, heading_style.font)
    apply_paragraph_style(p, heading_style)
    
    # 内容
    for para_info in section.paragraphs:
        # 添加图片
        if para_info.images:
            for img in para_info.images:
                try:
                    p_img = doc.add_paragraph()
                    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
                    run_img = p_img.add_run()
                    
                    # 计算宽度
                    width_cm = 10  # 默认宽度
                    run_img.add_picture(BytesIO(img.data), width=Cm(width_cm))
                except Exception as e:
                    print(f"添加图片失败: {e}")
        
        # 添加文字
        if para_info.text:
            p = doc.add_paragraph()
            
            if para_info.is_caption:
                # 图注居中
                run = p.add_run(para_info.text)
                apply_font_style(run.font, styles.body.font)
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            else:
                # 正文
                run = p.add_run(para_info.text)
                apply_font_style(run.font, styles.body.font)
                apply_paragraph_style(p, styles.body)


def add_references(doc: Document, references, styles: TemplateStyles):
    """添加参考文献"""
    # 标题
    p = doc.add_paragraph()
    run = p.add_run('参考文献')
    apply_font_style(run.font, styles.references_title.font)
    apply_paragraph_style(p, styles.references_title)
    
    # 条目
    for ref in references:
        p = doc.add_paragraph()
        run = p.add_run(ref)
        apply_font_style(run.font, styles.references_content.font)
        apply_paragraph_style(p, styles.references_content)


def add_acknowledgments(doc: Document, content: str, styles: TemplateStyles):
    """添加致谢"""
    # 标题
    p = doc.add_paragraph()
    run = p.add_run('致　谢')
    apply_font_style(run.font, styles.acknowledgments_title.font)
    apply_paragraph_style(p, styles.acknowledgments_title)
    
    # 内容
    p = doc.add_paragraph()
    run = p.add_run(content)
    apply_font_style(run.font, styles.acknowledgments_content.font)
    apply_paragraph_style(p, styles.acknowledgments_content)


# ============ 主程序 ============

def main():
    if len(sys.argv) < 4:
        print("Usage: python renderer.py <template_file> <thesis_file> <output_file>")
        sys.exit(1)
    
    template_file = sys.argv[1]
    thesis_file = sys.argv[2]
    output_file = sys.argv[3]
    
    try:
        print(f"1. 解析模板: {template_file}")
        styles = parse_template(template_file)
        
        print(f"2. 解析论文: {thesis_file}")
        thesis = parse_thesis(thesis_file)
        
        print(f"3. 渲染文档: {output_file}")
        render_thesis(thesis, styles, output_file)
        
        print(f"\n✅ 处理完成!")
        print(f"   输出文件: {output_file}")
        
    except Exception as e:
        print(f"❌ 处理失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
模板解析器 - 从模板 docx 中提取格式规则
不提取示例文本，只提取样式定义
"""

import zipfile
import lxml.etree as ET
from typing import Dict, Any, Optional
import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from models.semantic import (
    TemplateStyles, PageStyle, ParagraphStyle, FontStyle
)


def parse_template(file_path: str) -> TemplateStyles:
    """解析模板文件，提取格式规则"""
    styles = TemplateStyles()
    styles.name = os.path.basename(file_path)
    
    with zipfile.ZipFile(file_path, 'r') as zf:
        # 解析 styles.xml 获取样式定义
        if 'word/styles.xml' in zf.namelist():
            styles_xml = zf.read('word/styles.xml')
            extract_styles_from_xml(styles_xml, styles)
        
        # 解析 document.xml 获取页面设置
        if 'word/document.xml' in zf.namelist():
            doc_xml = zf.read('word/document.xml')
            extract_page_settings(doc_xml, styles)
    
    return styles


def extract_styles_from_xml(xml_bytes: bytes, styles: TemplateStyles):
    """从 styles.xml 提取样式定义"""
    root = ET.fromstring(xml_bytes)
    
    # 命名空间
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    
    # 提取 docDefaults
    doc_defaults = root.find('.//w:docDefaults', ns)
    if doc_defaults is not None:
        extract_doc_defaults(doc_defaults, styles, ns)
    
    # 提取各个样式
    for style_elem in root.findall('.//w:style', ns):
        style_id = style_elem.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}styleId', '')
        
        if style_id == 'Normal':
            extract_normal_style(style_elem, styles, ns)
        elif style_id == 'Heading1':
            extract_heading_style(style_elem, styles.h1, ns)
        elif style_id == 'Heading2':
            extract_heading_style(style_elem, styles.h2, ns)
        elif style_id == 'Heading3':
            extract_heading_style(style_elem, styles.h3, ns)


def extract_doc_defaults(doc_defaults: ET.Element, styles: TemplateStyles, ns: Dict):
    """提取文档默认设置"""
    # 提取默认字体
    rpr = doc_defaults.find('.//w:rPr', ns)
    if rpr is not None:
        extract_run_properties(rpr, styles.body.font, ns)
    
    # 提取默认段落设置
    ppr = doc_defaults.find('.//w:pPr', ns)
    if ppr is not None:
        extract_paragraph_properties(ppr, styles.body, ns)


def extract_normal_style(style_elem: ET.Element, styles: TemplateStyles, ns: Dict):
    """提取 Normal 样式"""
    # 提取 run 属性
    rpr = style_elem.find('.//w:rPr', ns)
    if rpr is not None:
        extract_run_properties(rpr, styles.body.font, ns)
    
    # 提取段落属性
    ppr = style_elem.find('.//w:pPr', ns)
    if ppr is not None:
        extract_paragraph_properties(ppr, styles.body, ns)


def extract_heading_style(style_elem: ET.Element, heading_style: ParagraphStyle, ns: Dict):
    """提取标题样式"""
    rpr = style_elem.find('.//w:rPr', ns)
    if rpr is not None:
        extract_run_properties(rpr, heading_style.font, ns)
    
    ppr = style_elem.find('.//w:pPr', ns)
    if ppr is not None:
        extract_paragraph_properties(ppr, heading_style, ns)


def extract_run_properties(rpr: ET.Element, font: FontStyle, ns: Dict):
    """提取 run 属性（字体、字号等）"""
    # 提取字体
    rFonts = rpr.find('.//w:rFonts', ns)
    if rFonts is not None:
        font.chinese_font = rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}eastAsia', font.chinese_font)
        font.english_font = rFonts.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}ascii', font.english_font)
    
    # 提取字号（半点单位，需要转换为 pt）
    sz = rpr.find('.//w:sz', ns)
    if sz is not None:
        val = sz.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val', '')
        if val:
            font.size_pt = float(val) / 2
    
    # 提取加粗
    b = rpr.find('.//w:b', ns)
    if b is not None:
        font.bold = True
    
    # 提取斜体
    i = rpr.find('.//w:i', ns)
    if i is not None:
        font.italic = True


def extract_paragraph_properties(ppr: ET.Element, pstyle: ParagraphStyle, ns: Dict):
    """提取段落属性"""
    # 提取行距
    spacing = ppr.find('.//w:spacing', ns)
    if spacing is not None:
        line = spacing.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}line', '')
        if line:
            # 行距单位是 240 分之 1，所以 360 = 1.5 倍
            pstyle.line_spacing = float(line) / 240
        
        before = spacing.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}before', '')
        if before:
            pstyle.space_before_pt = float(before) / 20
        
        after = spacing.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}after', '')
        if after:
            pstyle.space_after_pt = float(after) / 20
    
    # 提取首行缩进
    ind = ppr.find('.//w:ind', ns)
    if ind is not None:
        first_line = ind.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}firstLine', '')
        if first_line:
            # 单位是 twip，1 pt = 20 twip
            pstyle.first_line_indent_pt = float(first_line) / 20
    
    # 提取对齐方式
    jc = ppr.find('.//w:jc', ns)
    if jc is not None:
        val = jc.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}val', '')
        if val == 'center':
            pstyle.alignment = 'center'
        elif val == 'right':
            pstyle.alignment = 'right'
        elif val == 'both':
            pstyle.alignment = 'justify'


def extract_page_settings(doc_xml: bytes, styles: TemplateStyles):
    """从 document.xml 提取页面设置"""
    root = ET.fromstring(doc_xml)
    ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    
    # 查找 sectPr
    sect_pr = root.find('.//w:sectPr', ns)
    if sect_pr is not None:
        # 提取页面尺寸
        pg_sz = sect_pr.find('.//w:pgSz', ns)
        if pg_sz is not None:
            w = pg_sz.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}w', '')
            h = pg_sz.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}h', '')
            if w:
                # twip 转 cm (1 cm = 567 twip)
                styles.page.width_cm = float(w) / 567
            if h:
                styles.page.height_cm = float(h) / 567
        
        # 提取页边距
        pg_mar = sect_pr.find('.//w:pgMar', ns)
        if pg_mar is not None:
            top = pg_mar.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}top', '')
            bottom = pg_mar.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}bottom', '')
            left = pg_mar.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}left', '')
            right = pg_mar.get('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}right', '')
            
            if top:
                styles.page.margin_top_cm = float(top) / 567
            if bottom:
                styles.page.margin_bottom_cm = float(bottom) / 567
            if left:
                styles.page.margin_left_cm = float(left) / 567
            if right:
                styles.page.margin_right_cm = float(right) / 567


# ============ 主程序 ============

def main():
    if len(sys.argv) < 2:
        print("Usage: python template_parser.py <template_file>")
        sys.exit(1)
    
    template_file = sys.argv[1]
    
    try:
        print(f"解析模板: {template_file}")
        styles = parse_template(template_file)
        
        print("\n=== 模板样式规则 ===")
        print(json.dumps(styles.to_dict(), ensure_ascii=False, indent=2))
        
        print("\n✅ 模板解析完成!")
        
    except Exception as e:
        print(f"❌ 解析失败: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()

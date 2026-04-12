#!/usr/bin/env python3
"""
语义模型 - 统一的数据结构
"""

from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any
from enum import Enum


class HeadingLevel(Enum):
    H1 = 1
    H2 = 2
    H3 = 3


@dataclass
class CoverInfo:
    """封面信息"""
    title: str = ""
    english_title: str = ""
    college: str = ""
    major: str = ""
    student_name: str = ""
    student_id: str = ""
    study_period: str = ""
    supervisor: str = ""
    degree: str = ""
    date: str = ""


@dataclass
class AbstractInfo:
    """摘要信息"""
    title: str = ""
    content: str = ""
    keywords: List[str] = field(default_factory=list)


@dataclass
class ImageInfo:
    """图片信息"""
    data: bytes
    content_type: str
    filename: str
    width: Optional[int] = None
    height: Optional[int] = None


@dataclass
class TableInfo:
    """表格信息"""
    rows: List[List[str]]


@dataclass
class ParagraphInfo:
    """段落信息"""
    text: str
    images: List[ImageInfo] = field(default_factory=list)
    is_caption: bool = False


@dataclass
class SectionInfo:
    """章节信息"""
    level: HeadingLevel
    title: str
    paragraphs: List[ParagraphInfo] = field(default_factory=list)


@dataclass
class ThesisStructure:
    """论文语义结构"""
    cover: CoverInfo = field(default_factory=CoverInfo)
    abstract_cn: AbstractInfo = field(default_factory=AbstractInfo)
    abstract_en: AbstractInfo = field(default_factory=AbstractInfo)
    sections: List[SectionInfo] = field(default_factory=list)
    references: List[str] = field(default_factory=list)
    acknowledgments: str = ""
    tables: List[TableInfo] = field(default_factory=list)
    images: List[ImageInfo] = field(default_factory=list)
    
    def to_dict(self) -> Dict[str, Any]:
        """转换为字典（不含二进制数据）"""
        return {
            "cover": {
                "title": self.cover.title,
                "english_title": self.cover.english_title,
                "college": self.cover.college,
                "major": self.cover.major,
                "student_name": self.cover.student_name,
                "student_id": self.cover.student_id,
                "study_period": self.cover.study_period,
                "supervisor": self.cover.supervisor,
                "degree": self.cover.degree,
                "date": self.cover.date,
            },
            "abstract_cn": {
                "title": self.abstract_cn.title,
                "content": self.abstract_cn.content[:100] + "..." if len(self.abstract_cn.content) > 100 else self.abstract_cn.content,
                "keywords": self.abstract_cn.keywords,
            },
            "abstract_en": {
                "title": self.abstract_en.title,
                "content": self.abstract_en.content[:100] + "..." if len(self.abstract_en.content) > 100 else self.abstract_en.content,
                "keywords": self.abstract_en.keywords,
            },
            "sections": [
                {"level": s.level.value, "title": s.title, "paragraphs": len(s.paragraphs), "images": sum(len(p.images) for p in s.paragraphs)}
                for s in self.sections
            ],
            "references": len(self.references),
            "acknowledgments": len(self.acknowledgments),
            "tables": len(self.tables),
            "images": len(self.images),
        }


@dataclass
class FontStyle:
    """字体样式"""
    chinese_font: str = "宋体"
    english_font: str = "Times New Roman"
    size_pt: float = 12.0
    bold: bool = False
    italic: bool = False


@dataclass
class ParagraphStyle:
    """段落样式"""
    font: FontStyle = field(default_factory=FontStyle)
    line_spacing: float = 1.5
    first_line_indent_pt: float = 0.0
    alignment: str = "left"  # left, center, right, justify
    space_before_pt: float = 0.0
    space_after_pt: float = 0.0


@dataclass
class PageStyle:
    """页面样式"""
    width_cm: float = 21.0
    height_cm: float = 29.7
    margin_top_cm: float = 2.54
    margin_bottom_cm: float = 2.54
    margin_left_cm: float = 3.17
    margin_right_cm: float = 3.17


@dataclass
class TemplateStyles:
    """模板样式规则"""
    name: str = "自定义格式"
    description: str = ""
    
    page: PageStyle = field(default_factory=PageStyle)
    
    cover_title: ParagraphStyle = field(default_factory=ParagraphStyle)
    cover_label: ParagraphStyle = field(default_factory=ParagraphStyle)
    cover_content: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    abstract_title: ParagraphStyle = field(default_factory=ParagraphStyle)
    abstract_content: ParagraphStyle = field(default_factory=ParagraphStyle)
    abstract_keywords_label: ParagraphStyle = field(default_factory=ParagraphStyle)
    abstract_keywords_content: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    en_abstract_title: ParagraphStyle = field(default_factory=ParagraphStyle)
    en_abstract_content: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    h1: ParagraphStyle = field(default_factory=ParagraphStyle)
    h2: ParagraphStyle = field(default_factory=ParagraphStyle)
    h3: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    body: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    references_title: ParagraphStyle = field(default_factory=ParagraphStyle)
    references_content: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    acknowledgments_title: ParagraphStyle = field(default_factory=ParagraphStyle)
    acknowledgments_content: ParagraphStyle = field(default_factory=ParagraphStyle)
    
    def to_dict(self) -> Dict[str, Any]:
        """转换为字典"""
        return {
            "name": self.name,
            "description": self.description,
            "page": {
                "width_cm": self.page.width_cm,
                "height_cm": self.page.height_cm,
                "margin_top_cm": self.page.margin_top_cm,
                "margin_bottom_cm": self.page.margin_bottom_cm,
                "margin_left_cm": self.page.margin_left_cm,
                "margin_right_cm": self.page.margin_right_cm,
            },
            "body": {
                "chinese_font": self.body.font.chinese_font,
                "english_font": self.body.font.english_font,
                "size_pt": self.body.font.size_pt,
                "line_spacing": self.body.line_spacing,
                "first_line_indent_pt": self.body.first_line_indent_pt,
            },
            "h1": {
                "chinese_font": self.h1.font.chinese_font,
                "size_pt": self.h1.font.size_pt,
                "bold": self.h1.font.bold,
            },
            "h2": {
                "chinese_font": self.h2.font.chinese_font,
                "size_pt": self.h2.font.size_pt,
                "bold": self.h2.font.bold,
            },
        }
